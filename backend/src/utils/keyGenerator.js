/**
 * Generates sequential human-readable identifiers such as INC-1001 or DEP-2001
 * by checking the highest existing numeric suffix in the collection.
 */
const generateSequentialKey = async (Model, fieldName, prefix, startNumber = 1001) => {
  const regex = new RegExp(`^${prefix}-(\\d+)$`);
  const docs = await Model.find({ [fieldName]: regex })
    .select(fieldName)
    .lean();

  let maxNum = startNumber - 1;
  for (const doc of docs) {
    const match = String(doc[fieldName] || '').match(regex);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) {
        maxNum = num;
      }
    }
  }

  return `${prefix}-${maxNum + 1}`;
};

module.exports = { generateSequentialKey };
