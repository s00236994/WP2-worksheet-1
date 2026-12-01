import { Schema, model } from 'mongoose';

const refreshTokenSchema = new Schema(
  {
    tokenHash: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // TTL index: MongoDB deletes the document automatically once this date passes
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { timestamps: true }
);

export const RefreshTokenModel = model('RefreshToken', refreshTokenSchema);
