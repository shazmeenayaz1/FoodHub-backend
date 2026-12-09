import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: true },
    phone: { type: String, default: '' },
    image: { type: String, default: '' },
    verified: { type: Boolean, default: false },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    verificationCode: { type: String, default: null },
    verificationCodeExpires: { type: Date, default: null },
    loginCodeHash: String,
    loginCodeExpires: Date,
    loginCodeAttempts: Number,
    resetCode: { type: String, default: null },
    resetCodeExpires: { type: Date, default: null },
  },
  { timestamps: true }
);

// Never expose the password hash or verification codes in JSON responses
userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.password;
    delete ret.__v;
    delete ret.verificationCode;
    delete ret.verificationCodeExpires;
    delete ret.loginCodeHash;
    delete ret.loginCodeExpires;
    delete ret.loginCodeAttempts;
    delete ret.resetCode;
    delete ret.resetCodeExpires;
    return ret;
  },
});

export default mongoose.model('User', userSchema);
