-- 초대 링크 하나로 여러 콜표를 초대할 수 있게 같은 토큰을 여러 줄에서 쓰도록 한다
DROP INDEX "SheetInviteLink_tokenHash_key";
CREATE INDEX "SheetInviteLink_tokenHash_idx" ON "SheetInviteLink"("tokenHash");
