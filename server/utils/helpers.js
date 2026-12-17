const mongoose = require('mongoose');

exports.escapeRegex = (str = '') => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

exports.isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

exports.pick = (obj, keys) => {
  const out = {};
  for (const key of keys) {
    if (obj[key] !== undefined) {
      out[key] = obj[key];
    }
  }
  return out;
};
