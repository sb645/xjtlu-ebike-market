-- Replace 5 misnamed zones with XJTLU's authentic 2 campuses & 4 Suzhou dorms.
CREATE TYPE "CampusZone_new" AS ENUM ('WENXING', 'WENYUAN', 'WENHUI', 'WENCUI', 'SUZHOU_CAMPUS', 'TAICANG');

ALTER TABLE "User" ALTER COLUMN "campusZone" DROP DEFAULT;

ALTER TABLE "User"
  ALTER COLUMN "campusZone" TYPE "CampusZone_new"
  USING (
    CASE "campusZone"::text
      WHEN 'WENXING_WENCUI' THEN 'WENXING'
      WHEN 'HANLIN_DUSHU' THEN 'WENYUAN'
      WHEN 'SIP_NORTH' THEN 'SUZHOU_CAMPUS'
      WHEN 'SIP_SOUTH' THEN 'WENHUI'
      WHEN 'TAICANG' THEN 'TAICANG'
      ELSE 'WENXING'
    END
  )::"CampusZone_new";

ALTER TABLE "Vehicle"
  ALTER COLUMN "campusZone" TYPE "CampusZone_new"
  USING (
    CASE "campusZone"::text
      WHEN 'WENXING_WENCUI' THEN 'WENXING'
      WHEN 'HANLIN_DUSHU' THEN 'WENYUAN'
      WHEN 'SIP_NORTH' THEN 'SUZHOU_CAMPUS'
      WHEN 'SIP_SOUTH' THEN 'WENHUI'
      WHEN 'TAICANG' THEN 'TAICANG'
      ELSE 'WENXING'
    END
  )::"CampusZone_new";

DROP TYPE "CampusZone";
ALTER TYPE "CampusZone_new" RENAME TO "CampusZone";
ALTER TABLE "User" ALTER COLUMN "campusZone" SET DEFAULT 'WENXING';
