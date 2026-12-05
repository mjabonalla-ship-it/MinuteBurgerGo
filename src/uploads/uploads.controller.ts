import {
  BadRequestException,
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { ImageStore } from './image-store.js';

/** 5 MB, as the Add Product screen says. A bigger file is a 413. */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

interface UploadedImage {
  buffer: Buffer;
  size: number;
}

@Controller('uploads')
export class UploadsController {
  constructor(private readonly images: ImageStore) {}

  /**
   * A photo from the phone (profile picture or product photo), sent as
   * multipart/form-data in a "file" field. 201 with { url: "/images/..." };
   * put that url in PATCH /me (avatarUrl) or a product (imageUrl).
   */
  @Can.Anyone()
  @Post('images')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_IMAGE_BYTES, files: 1, fields: 0 },
    }),
  )
  async uploadImage(@UploadedFile() file?: UploadedImage) {
    if (!file?.buffer?.length)
      throw new BadRequestException('Send the photo in a "file" field');
    return { url: await this.images.save(file.buffer) };
  }
}
