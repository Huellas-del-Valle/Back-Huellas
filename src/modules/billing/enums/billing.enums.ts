export enum InvoiceStatus {
  PAGADA = 'PAGADA',
  PENDIENTE = 'PENDIENTE',
  PARCIAL = 'PARCIAL',
  ANULADA = 'ANULADA',
}

export enum PaymentMethod {
  EFECTIVO = 'EFECTIVO',
  TARJETA = 'TARJETA',
  TRANSFERENCIA = 'TRANSFERENCIA',
  CREDITO = 'CREDITO',
  OTRO = 'OTRO',
}

export enum CreditStatus {
  PENDIENTE = 'PENDIENTE',
  PARCIAL = 'PARCIAL',
  PAGADO = 'PAGADO',
  VENCIDO = 'VENCIDO',
}

export enum CashSessionStatus {
  ABIERTA = 'ABIERTA',
  CERRADA = 'CERRADA',
}
