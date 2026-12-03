ALTER TABLE "MoneyEntry" ADD COLUMN "unitPrice" DECIMAL(12,2);
ALTER TABLE "MoneyEntry" ADD CONSTRAINT "MoneyEntry_unitPrice_check"
    CHECK ("unitPrice" IS NULL OR ("unitPrice" > 0 AND "scope" = 'SHARED' AND "splitMode" = 'CUSTOM' AND NOT "followsContext"));
