import { prisma } from "../prisma";

const GUEST_LIMIT = 2;

export async function checkAndIncrementUsage({userId, guestId}: { 
    userId?: string
    guestId?: string
}) {  
    const existingUsage = await prisma.usage.findFirst({
        where: {
            userId: userId ?? null,
            gustId: guestId ?? null
        }
    });

    const usage = existingUsage 
        ? await prisma.usage.update({
            where: { id: existingUsage.id },
            data: { count: { increment: 1 } }
        })
        : await prisma.usage.create({
            data: {
                userId: userId ?? null,
                gustId: guestId ?? null,
                count: 1
            }
        });

    if(!userId && usage.count > GUEST_LIMIT){
        return { 
            allowed: false, 
            remaning: 0
        }
    }

    return {
        allowed: true, 
        remaning: userId ? Infinity : Math.max(0 , GUEST_LIMIT - usage.count)
    }   
    
}







