/** How the money moved. Cash rules look only at `cash`. */
export enum TransactionChannel {
  Cash = 'cash',
  Transfer = 'transfer',
  Card = 'card',
  Wallet = 'wallet',
}
