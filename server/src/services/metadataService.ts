import { Specialty } from "../models/Specialty.js";

export interface MetadataItemDto {
  id: string;
  nameAr: string;
}

export interface MetadataResponseDto {
  specialties: MetadataItemDto[];
}

export async function getMetadata(): Promise<MetadataResponseDto> {
  const specialties = await Specialty.find()
    .select("nameAr")
    .sort({ _id: 1 })
    .lean();

  return {
    specialties: specialties.map((item) => ({
      id: String(item._id),
      nameAr: item.nameAr,
    })),
  };
}
