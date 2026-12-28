ALTER TABLE "CallSheet" ADD COLUMN "revision" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "SheetCollaborator" (
    "sheetId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "invitedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptedAt" TIMESTAMP(3),
    CONSTRAINT "SheetCollaborator_pkey" PRIMARY KEY ("sheetId", "userId"),
    CONSTRAINT "SheetCollaborator_sheetId_fkey" FOREIGN KEY ("sheetId") REFERENCES "CallSheet"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SheetCollaborator_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "SheetCollaborator_userId_acceptedAt_idx" ON "SheetCollaborator"("userId", "acceptedAt");

ALTER TABLE "SheetCollaborator" ENABLE ROW LEVEL SECURITY;
