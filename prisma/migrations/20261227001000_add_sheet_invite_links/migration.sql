CREATE TABLE "SheetInviteLink" (
    "sheetId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SheetInviteLink_pkey" PRIMARY KEY ("sheetId"),
    CONSTRAINT "SheetInviteLink_sheetId_fkey" FOREIGN KEY ("sheetId") REFERENCES "CallSheet"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "SheetInviteLink_tokenHash_key" ON "SheetInviteLink"("tokenHash");
ALTER TABLE "SheetInviteLink" ENABLE ROW LEVEL SECURITY;
