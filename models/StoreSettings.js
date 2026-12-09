import mongoose from 'mongoose';

const storeSettingsSchema = new mongoose.Schema({
  _id: String,
  maintenanceEnabled: { type: Boolean, default: false },
});

export default mongoose.model('StoreSettings', storeSettingsSchema);
