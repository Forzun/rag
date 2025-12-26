import express, { Request, Response } from 'express';
import jwt from "jsonwebtoken";
import { userMiddleware } from './middleware/auth';
import cors from "cors";
import { toNodeHandler, fromNodeHeaders } from "better-auth/node";
import { auth } from './utils/auth';
import { summarizeText } from './llm/header';
import { prisma } from './prisma';
import { checkAndIncrementUsage } from './usage/checkUsage';

const app = express();

app.use("/api/auth", toNodeHandler(auth));


app.use(
    cors({
      origin: "http://localhost:3000",
      credentials: true,
    })
  );
  

app.use(express.json());


app.get("/api/me", async (req: Request , res: Response) => { 
    const session = await auth.api.getSession({ 
        headers: fromNodeHeaders(req.headers),  
    })

    if(!session) { 
        return res.status(401).json({ 
            error: "Unauthorized"
        });
    }

    console.log(session);
    
    return res.json({ 
        user:session.user
    })
})

const JWT_SECRET = 'secrect';

interface UserProps { 
    username: string, 
    password: string | number
    token?: string;
}

const user:UserProps[] = [];

app.post("/signup" , async (req: Request , res: Response) => {  
    const  { email , password , name } = req.body;

    const existingUser = await prisma.user.findUnique({ 
        where:{ 
            email: email,
        }
    })

    if(existingUser){ 
        return res.status(409).json({ 
            result: false, 
            message: "user in already logined"
        })
    }

    console.log(email , password , name)
    const user = await auth.api.signUpEmail({ 
        body:{ 
            email, 
            password,
            name,
        }
    })
    console.log(user)

    if(user){ 
        res.status(200).json({ 
            success:true, 
            message:"Signup sucessfully"
        })
    }

})


app.get("/name/:username", (req: Request , res:Response) => { 
    const username = req.params.username; 

    const findUser = user.find(user => user.username == username); 
    
    if(findUser){ 
        res.send({ 
            findUser,
        })
    }

})

app.post("/signin", (req: Request , res:Response) => { 
    const {username , password } = req.body; 

    const findUser = user.find(user => user.username == username);
    
    if(findUser){
        const token = jwt.sign({
            username: findUser.username
        }, JWT_SECRET);

        console.log(token);
        findUser.token = token;
        
        res.status(200).json({ 
            sucess: true, 
            message:"sucessfull",
            data: findUser
        })

    } else {
        res.status(401).json({
            message: "Invalid credentials"
        })
    }
})

app.get("/me" , (req:Request , res: Response) => { 
    const authHeader = req.headers.authorization; 
    
    const token = authHeader?.startsWith('Bearer ') 
        ? authHeader.substring(7) 
        : authHeader;
    
    if (!token) {
        return res.status(401).json({ 
            message: "No token provided"
        });
    }
    
    const findUser = user.find(user => user.token === token);
    console.log("token: " , token , findUser)

    if(findUser){ 
        return res.json({ 
            findUser
        })
    } else { 
        return res.status(401).json({ 
            message: "Unauthorized"
        })
    }
})

app.get("/api/health" , (_req , res) => { 
    res.json({
        ok: true,
    })
})

app.get("/allUser" , userMiddleware , (req: Request , res:Response) => { 
    const AllUser = user.find(user => user.username === req.userId); 
})

app.post('/api/llm/summarize', async (req: Request , res: Response) => { 
    try{ 
        const text  = req.body;
        console.log(text);
        if (!text) {
          return res.status(400).json({ error: "text is required" });
        }

            const summary = await summarizeText(text);
            res.json({ summary })

    }catch(error){ 
        console.log(error);
        res.status(400).json({
            result: false, 
            error: error,
            message:"LLM error"
        })
    }
})

app.post("/chat", async(req: Request, res: Response) => {
    try{
        const session = await auth.api.getSession({ 
            headers: fromNodeHeaders(req.headers)
        });
        console.log("Server headers...", session);

        const userId = session?.user?.id; 
        const guestId = userId ? undefined : req.guestId;
        
        const usage = await checkAndIncrementUsage({userId , guestId}); 
        
        if (!usage.allowed) {
            return res.status(403).json({
              error: "LIMIT_EXCEEDED",
              message: "Free limit exceeded. Login to use more credits.",
            });
          }

          const { prompt } = req.body; 
          const result = await summarizeText(prompt);

          return res.json({
             result: result, 
             remaining: usage.remaning
          })
    } catch (error){
        console.error(error);
        res.status(500).json({
            error: "Server error"
        })
    }
})


app.listen(3005);