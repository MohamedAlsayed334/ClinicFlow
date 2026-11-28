import bcrypt from "bcrypt";
import { ar } from "../content/ar.js";
import { Doctor } from "../models/Doctor.js";
import { IUser, User } from "../models/User.js";
import { validateCredentials } from "../utils/credentials.js";
import {
  AppError,
  createNotFoundError,
  createValidationError,
  isDuplicateKeyError,
} from "../utils/errors.js";
import { isValidObjectId, normalizeEmail } from "../utils/validation.js";
import { LoginInput, toUserDto, UserDto } from "./authService.js";

const BCRYPT_ROUNDS = 10;

export async function createDoctorAccount(
  doctorId: string,
  input: LoginInput,
): Promise<UserDto> {
  const fields = validateCredentials(input.email, input.password);
  if (Object.keys(fields).length > 0) {
    throw createValidationError(fields);
  }
  if (!isValidObjectId(doctorId)) {
    throw createNotFoundError(ar.doctorNotFound);
  }

  const doctor = await Doctor.findById(doctorId);
  if (!doctor) {
    throw createNotFoundError(ar.doctorNotFound);
  }
  if (doctor.userId) {
    throw new AppError(409, "DOCTOR_ACCOUNT_EXISTS", ar.doctorAccountExists);
  }

  const email = normalizeEmail(input.email);
  if (await User.exists({ email })) {
    throw new AppError(409, "EMAIL_TAKEN", ar.emailTaken);
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  let user: IUser;
  try {
    user = await User.create({
      name: doctor.nameAr,
      email,
      passwordHash,
      role: "doctor",
    });
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      throw new AppError(409, "EMAIL_TAKEN", ar.emailTaken);
    }
    throw err;
  }

  try {
    doctor.userId = user._id;
    await doctor.save();
  } catch (err) {
    await User.deleteOne({ _id: user._id });
    throw err;
  }

  return toUserDto(user);
}
