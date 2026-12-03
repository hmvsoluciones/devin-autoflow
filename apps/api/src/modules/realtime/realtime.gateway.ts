import { OnGatewayConnection, WebSocketGateway, WebSocketServer, SubscribeMessage, ConnectedSocket, MessageBody } from '@nestjs/websockets';
import { JwtService } from '@nestjs/jwt';
import { Server, Socket } from 'socket.io';
import { JwtPayload } from '../../common/auth';

/**
 * Canales:
 *  - t:{tenantId}   personal del negocio (tablero, caja, lavadores)
 *  - o:{token}      página pública de seguimiento del cliente
 * Para escalar horizontalmente se añade @socket.io/redis-adapter sin cambiar este código.
 */
@WebSocketGateway({ cors: { origin: true, credentials: true } })
export class RealtimeGateway implements OnGatewayConnection {
  @WebSocketServer() server: Server;

  constructor(private readonly jwt: JwtService) {}

  handleConnection(client: Socket) {
    const token = client.handshake.auth?.token as string | undefined;
    if (!token) return;
    try {
      const p = this.jwt.verify<JwtPayload>(token);
      client.join(`t:${p.tid}`);
    } catch {
      // conexión anónima: sólo puede seguir órdenes por token
    }
  }

  @SubscribeMessage('track')
  track(@ConnectedSocket() client: Socket, @MessageBody() token: string) {
    if (typeof token === 'string' && token.length <= 24) client.join(`o:${token}`);
    return { ok: true };
  }

  orderChanged(tenantId: string, publicToken: string, payload: Record<string, unknown>) {
    if (!this.server) return;
    this.server.to(`t:${tenantId}`).emit('order.changed', payload);
    this.server.to(`o:${publicToken}`).emit('track.changed', payload);
  }
}
