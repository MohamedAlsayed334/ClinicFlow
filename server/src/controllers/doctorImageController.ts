import { NextFunction, Request, Response } from "express";
import { fetchDoctorImage } from "../services/doctorImageService.js";

export async function getDoctorImageHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const image = await fetchDoctorImage(req.params.id);
    res.setHeader("Content-Type", image.contentType);
    res.setHeader("Cache-Control", `public, max-age=${image.maxAgeSeconds}`);
    if (image.contentLength) {
      res.setHeader("Content-Length", image.contentLength);
    }
    image.body.pipe(res);
  } catch (err) {
    next(err);
  }
}
