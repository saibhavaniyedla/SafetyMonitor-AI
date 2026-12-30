import mongoose from 'mongoose';

const scanSchema = new mongoose.Schema({
  officerId: {
    type: String,
    required: true,
  },
  clientId: {
    type: String,
    required: true,
  },
  scanDetails: {
    type: Object,
    required: true,
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
});

export default mongoose.model('Scan', scanSchema);