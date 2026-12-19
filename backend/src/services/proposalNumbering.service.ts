import { Prisma } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';

export function formatProposalNumberString(
  prefix: string,
  format: string,
  sequence: number,
  year = new Date().getFullYear()
): string {
  const cleanPrefix = (prefix || 'AV-PROP').trim();
  const cleanFormat = (format || '{PREFIX}-{YYYY}-{SEQ}').trim();
  const paddedSeq = String(Math.max(1, Math.floor(sequence))).padStart(4, '0');

  return cleanFormat
    .replace(/\{PREFIX\}/g, cleanPrefix)
    .replace(/\{YYYY\}/g, String(year))
    .replace(/\{YY\}/g, String(year).slice(-2))
    .replace(/\{SEQ\}/g, paddedSeq);
}

/**
 * Concurrency-safe, transactional proposal number generator scoped per organization & year.
 * Uses PostgreSQL atomic INSERT ... ON CONFLICT DO UPDATE RETURNING to prevent duplicates
 * under simultaneous requests.
 */
export async function allocateProposalNumberTx(
  tx: Prisma.TransactionClient,
  organizationId: string,
  year = new Date().getFullYear()
): Promise<string> {
  const [seqRows, settings] = await Promise.all([
    tx.$queryRaw<Array<{ lastNumber: number }>>`
      INSERT INTO "ProposalSequence" ("id", "organizationId", "year", "lastNumber", "updatedAt")
      VALUES (${uuidv4()}, ${organizationId}, ${year}, 1, NOW())
      ON CONFLICT ("organizationId", "year")
      DO UPDATE SET
        "lastNumber" = "ProposalSequence"."lastNumber" + 1,
        "updatedAt" = NOW()
      RETURNING "lastNumber"
    `,
    tx.proposalSettings.findUnique({
      where: { organizationId },
      select: { numberingPrefix: true, numberingFormat: true },
    }),
  ]);

  const sequence = seqRows[0]?.lastNumber ?? 1;
  const prefix = settings?.numberingPrefix || 'AV-PROP';
  const format = settings?.numberingFormat || '{PREFIX}-{YYYY}-{SEQ}';

  return formatProposalNumberString(prefix, format, sequence, year);
}
