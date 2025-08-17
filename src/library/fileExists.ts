import { access, constants } from "fs/promises"

export async function fileExists(filePath: string) {
  try {
    await access(filePath, constants.F_OK);
    return true;
  } catch (error) {
    // 捕获到错误，通常意味着文件不存在或无权访问
    return false;
  }
}