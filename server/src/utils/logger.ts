// logger function to the requests

import { NextFunction, Request, Response } from "express";

async function logger(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const start = Date.now();
  const { method, url } = req;
  const userAgent = req.headers["user-agent"];
  const ip = req.ip;
  const { statusCode } = res;
  const log = `${method} ${url} ${statusCode} ${Date.now() - start}ms - ${userAgent} - ${ip}`;
  console.log(log);
  next();
}

export { logger };
export default logger;
