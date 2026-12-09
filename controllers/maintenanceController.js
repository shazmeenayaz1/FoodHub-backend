import StoreSettings from '../models/StoreSettings.js';

const settingsId = 'store';

export async function readMaintenance(session = null) {
  const settings = await StoreSettings.findById(settingsId).session(session).lean();
  return settings?.maintenanceEnabled === true;
}

export async function getMaintenance(req, res, next) {
  try {
    res.set('Cache-Control', 'no-store');
    res.json({ success: true, data: { enabled: await readMaintenance() } });
  } catch (error) {
    next(error);
  }
}

export async function updateMaintenance(req, res, next) {
  try {
    const { enabled } = req.body;
    if (typeof enabled !== 'boolean') {
      return res.status(400).json({ success: false, message: 'Choose whether maintenance mode is enabled.' });
    }
    const settings = await StoreSettings.findOneAndUpdate(
      { _id: settingsId },
      { $set: { maintenanceEnabled: enabled } },
      { upsert: true, new: true },
    );
    res.json({ success: true, data: { enabled: settings.maintenanceEnabled } });
  } catch (error) {
    next(error);
  }
}

