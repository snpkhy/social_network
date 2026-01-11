import { Injectable, ExecutionContext } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  handleRequest(err: any, user: any, info: any, context: ExecutionContext, status?: any) {
    if (err) {
      throw err;
    }
    
    if (!user) {
      const error = new Error('Unauthorized');
      (error as any).status = 401;
      throw error;
    }
    
    return super.handleRequest(err, user, info, context, status);
  }
}