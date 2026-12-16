import prisma from '../utils/prisma.js';

/**
 * Bulk save parsed valid leads into database using Prisma
 */
export const saveLeadsToDatabase = async (leads) => {
  if (!leads || leads.length === 0) {
    return { count: 0 };
  }

  // Create leads in transaction / createMany
  const result = await prisma.lead.createMany({
    data: leads,
    skipDuplicates: false,
  });

  return result;
};
