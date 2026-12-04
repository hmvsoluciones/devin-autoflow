import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { OrderStatus, Role } from '@prisma/client';
import { CurrentUser, Roles } from '../../common/auth';
import { TenantContext } from '../../common/tenant-context';
import { AssignDto, CancelDto, CreateOrderDto, PayOrderDto, QuoteDto } from './orders.dto';
import { OrdersService } from './orders.service';

@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get('board')
  board(@Query('branchId') branchId?: string, @CurrentUser() user?: TenantContext) {
    return user?.role === Role.LAVADOR ? this.orders.washerBoard(user.userId!) : this.orders.board(branchId);
  }

  @Roles(Role.RECEPCION, Role.CAJA)
  @Get()
  list(@Query() q: { from?: string; to?: string; status?: OrderStatus; search?: string; page?: string }) {
    return this.orders.list(q);
  }

  @Roles(Role.RECEPCION, Role.CAJA)
  @Get(':id')
  get(@Param('id') id: string) {
    return this.orders.get(id);
  }

  @Roles(Role.RECEPCION, Role.CAJA)
  @Post()
  create(@Body() dto: CreateOrderDto) {
    return this.orders.create(dto);
  }

  @Roles(Role.CAJA)
  @Post(':id/quote')
  quote(@Param('id') id: string, @Body() dto: QuoteDto) {
    return this.orders.quote(id, dto.rewardCode);
  }

  @Roles(Role.CAJA)
  @Post(':id/pay')
  pay(@Param('id') id: string, @Body() dto: PayOrderDto) {
    return this.orders.pay(id, dto);
  }

  @Roles(Role.RECEPCION, Role.CAJA)
  @Post(':id/assign')
  assign(@Param('id') id: string, @Body() dto: AssignDto) {
    return this.orders.assign(id, dto);
  }

  @Roles(Role.LAVADOR, Role.RECEPCION)
  @Post(':id/finish')
  finish(@Param('id') id: string) {
    return this.orders.finish(id);
  }

  @Roles(Role.RECEPCION, Role.CAJA)
  @Post(':id/notify')
  notify(@Param('id') id: string) {
    return this.orders.notifyReady(id);
  }

  @Roles(Role.RECEPCION, Role.CAJA)
  @Post(':id/deliver')
  deliver(@Param('id') id: string) {
    return this.orders.deliver(id);
  }

  @Roles(Role.RECEPCION, Role.CAJA)
  @Post(':id/cancel')
  cancel(@Param('id') id: string, @Body() dto: CancelDto) {
    return this.orders.cancel(id, dto.reason);
  }
}
