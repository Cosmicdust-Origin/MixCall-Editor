import type { Prisma } from '@prisma/client'

export function editableSheetBy(userId: string): Prisma.CallSheetWhereInput {
  return { OR: [{ userId }, { collaborators: { some: { userId, acceptedAt: { not: null } } } }] }
}

// 여러 콜표를 잠글 때는 늘 같은 순서로 잠가 서로 기다리다 멈추지 않게 한다
export async function lockSheets(tx: Prisma.TransactionClient, ids: string[]) {
  await tx.$queryRaw`SELECT "id" FROM "CallSheet" WHERE "id" = ANY(${ids}) ORDER BY "id" FOR UPDATE`
}

export async function lockSheet(tx: Prisma.TransactionClient, id: string) {
  await tx.$queryRaw`SELECT "id" FROM "CallSheet" WHERE "id" = ${id} FOR UPDATE`
}
