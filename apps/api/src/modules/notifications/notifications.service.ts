import { Injectable, Logger } from '@nestjs/common';
import { NotificationStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';

export const DEFAULT_READY_MESSAGE =
  '¡Hola {cliente}! Tu {vehiculo} con placas {placa} ya está listo en {negocio}. ' +
  'Total: {total}. Sigue tu servicio aquí: {link}';

/** Normaliza teléfonos mexicanos a formato internacional (52 + 10 dígitos). */
export function toMxE164(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `52${digits}`;
  if (digits.length === 13 && digits.startsWith('521')) return `52${digits.slice(3)}`;
  return digits;
}

export function renderTemplate(tpl: string, vars: Record<string, string>) {
  return tpl.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m);
}

interface SendResult {
  status: NotificationStatus;
  link?: string;
  providerId?: string;
}

/**
 * WhatsApp con tres modos:
 *  - link   (default): genera un enlace wa.me; el personal lo abre y envía con un toque. Costo $0.
 *  - twilio : API de Twilio WhatsApp.
 *  - meta   : WhatsApp Cloud API de Meta (requiere plantilla aprobada para mensajes iniciados por negocio).
 */
@Injectable()
export class NotificationsService {
  private readonly log = new Logger('WhatsApp');
  constructor(private readonly prisma: PrismaService) {}

  async whatsapp(orderId: string, phone: string, body: string) {
    const to = toMxE164(phone);
    let result: SendResult;
    try {
      result = await this.dispatch(to, body);
    } catch (e) {
      this.log.warn(`Fallo al enviar a ${to}: ${(e as Error).message}`);
      result = { status: NotificationStatus.FALLIDO };
    }
    const link = result.link ?? `https://wa.me/${to}?text=${encodeURIComponent(body)}`;
    return this.prisma.db.notification.create({
      data: { orderId, to, body, status: result.status, link, providerId: result.providerId } as any,
    });
  }

  private async dispatch(to: string, body: string): Promise<SendResult> {
    const provider = process.env.WHATSAPP_PROVIDER ?? 'link';
    if (provider === 'twilio' && process.env.TWILIO_ACCOUNT_SID) {
      const sid = process.env.TWILIO_ACCOUNT_SID;
      const auth = Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64');
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: 'POST',
        headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ From: process.env.TWILIO_WHATSAPP_FROM ?? '', To: `whatsapp:+${to}`, Body: body }),
      });
      if (!res.ok) throw new Error(`Twilio ${res.status}`);
      const json: any = await res.json();
      return { status: NotificationStatus.ENVIADO, providerId: json.sid };
    }
    if (provider === 'meta' && process.env.META_WA_TOKEN) {
      const res = await fetch(`https://graph.facebook.com/v20.0/${process.env.META_WA_PHONE_ID}/messages`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.META_WA_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'text', text: { body } }),
      });
      if (!res.ok) throw new Error(`Meta ${res.status}`);
      const json: any = await res.json();
      return { status: NotificationStatus.ENVIADO, providerId: json.messages?.[0]?.id };
    }
    return { status: NotificationStatus.ENLACE };
  }
}
