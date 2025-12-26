import { Request, Response, NextFunction } from 'express';
import { hashPassword } from '../utils/hash-password';


export function guestMiddleware(req: Request , res: Response , next: NextFunction) { 
    if(!req.cookies.guest_id){
        const guestId = hashPassword({ size: 10 });
        res.cookie("guest_id" , guestId , { 
            httpOnly: true, 
            sameSite: "lax", 
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });
        req.guestId = guestId;
    } else { 
        req.guestId = req.cookies.guest_id; 
    }
    next();
}
