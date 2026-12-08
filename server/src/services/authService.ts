import bcrypt from "bcrypt";
import { ar } from "../content/ar.js";
import { IUser, User, UserRole } from "../models/User.js";
import { validateCredentials } from "../utils/credentials.js";
import {
  AppError,
  createValidationError,
  isDuplicateKeyError,
} from "../utils/errors.js";
import {
  isValidEmail,
  isValidName,
  isValidObjectId,
  normalizeEmail,
  normalizeName,
} from "../utils/validation.js";

const BCRYPT_ROUNDS = 10;

export interface UserDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
}

export interface RegisterPatientInput {
  name: string;
  email: string;
  password: string;
  role?: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export function toUserDto(user: IUser): UserDto {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive !== false,
  };
}

export async function registerPatient(
  input: RegisterPatientInput,
): Promise<UserDto> {
  const fields: Record<string, string> = validateCredentials(
    input.email,
    input.password,
  );
  if (!isValidName(input.name)) {
    fields.name = ar.invalidName;
  }
  if (input.role && input.role !== "patient") {
    fields.role = ar.invalidRole;
  }
  if (Object.keys(fields).length > 0) {
    throw createValidationError(fields);
  }

  const email = normalizeEmail(input.email);
  if (await User.exists({ email })) {
    throw new AppError(409, "EMAIL_TAKEN", ar.emailTaken);
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  try {
    const user = await User.create({
      name: normalizeName(input.name),
      email,
      passwordHash,
      role: "patient",
    });
    return toUserDto(user);
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      throw new AppError(409, "EMAIL_TAKEN", ar.emailTaken);
    }
    throw err;
  }
}

export async function loginUser(input: LoginInput): Promise<UserDto> {
  if (!isValidEmail(input.email)) {
    throw createValidationError({ email: ar.invalidEmail });
  }

  const user = await User.findOne({ email: normalizeEmail(input.email) });
  if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
    throw new AppError(401, "INVALID_CREDENTIALS", ar.invalidCredentials);
  }
  if (user.isActive === false) {
    throw new AppError(403, "ACCOUNT_DISABLED", ar.accountDisabled);
  }
  return toUserDto(user);
}

export async function getUserById(id: string): Promise<UserDto | null> {
  if (!isValidObjectId(id)) {
    return null;
  }
  const user = await User.findById(id);
  return user ? toUserDto(user) : null;
}
