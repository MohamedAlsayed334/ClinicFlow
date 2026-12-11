import bcrypt from "bcrypt";
import { ar } from "../content/ar.js";
import { IUser, User, UserRole } from "../models/User.js";
import { validateCredentials } from "../utils/credentials.js";
import {
  AppError,
  createNotFoundError,
  createValidationError,
  isDuplicateKeyError,
} from "../utils/errors.js";
import {
  isValidName,
  isValidObjectId,
  normalizeEmail,
  normalizeName,
} from "../utils/validation.js";
import { UserDto, toUserDto } from "./authService.js";

const BCRYPT_ROUNDS = 10;

export interface StaffUserDto extends UserDto {
  createdAt: string;
}

export interface CreateStaffInput {
  name: string;
  email: string;
  password: string;
}

export interface ResetStaffPasswordInput {
  password: string;
}

function toStaffDto(user: IUser): StaffUserDto {
  return {
    ...toUserDto(user),
    createdAt: user.createdAt.toISOString(),
  };
}

function ensureEmployee(user: IUser | null): IUser {
  if (!user || user.role !== "employee") {
    throw createNotFoundError(ar.staff.notFound);
  }
  return user;
}

export async function listStaffUsers(): Promise<{ staff: StaffUserDto[] }> {
  const users = await User.find({ role: "employee" }).sort({ createdAt: -1 });
  return { staff: users.map(toStaffDto) };
}

export async function createStaffUser(
  input: CreateStaffInput,
): Promise<StaffUserDto> {
  const fields = validateCredentials(input.email, input.password);
  if (!isValidName(input.name)) {
    fields.name = ar.invalidName;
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
      role: "employee" as UserRole,
      isActive: true,
    });
    return toStaffDto(user);
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      throw new AppError(409, "EMAIL_TAKEN", ar.emailTaken);
    }
    throw err;
  }
}

export async function resetStaffPassword(
  id: string,
  input: ResetStaffPasswordInput,
): Promise<StaffUserDto> {
  if (!isValidObjectId(id)) {
    throw createNotFoundError(ar.staff.notFound);
  }
  const fields = validateCredentials("staff@example.com", input.password);
  if (fields.password) {
    throw createValidationError({ password: fields.password });
  }
  const user = ensureEmployee(await User.findById(id));
  user.passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  await user.save();
  return toStaffDto(user);
}

export async function setStaffActive(
  id: string,
  isActive: boolean,
  actorId: string,
): Promise<StaffUserDto> {
  if (!isValidObjectId(id)) {
    throw createNotFoundError(ar.staff.notFound);
  }
  if (!isActive && id === actorId) {
    throw new AppError(409, "CANNOT_DISABLE_SELF", ar.staff.cannotDisableSelf);
  }
  const user = ensureEmployee(await User.findById(id));
  user.isActive = isActive;
  await user.save();
  return toStaffDto(user);
}

// Permanent removal: employee accounts hold no references in other
// collections (appointment cancellation records the role, not the user),
// so the document can be deleted outright and its email reused later.
export async function deleteStaffUser(
  id: string,
  actorId: string,
): Promise<{ id: string }> {
  if (!isValidObjectId(id)) {
    throw createNotFoundError(ar.staff.notFound);
  }
  if (id === actorId) {
    throw new AppError(409, "CANNOT_DELETE_SELF", ar.staff.cannotDeleteSelf);
  }
  const user = ensureEmployee(await User.findById(id));
  await user.deleteOne();
  return { id };
}
