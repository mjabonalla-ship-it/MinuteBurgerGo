import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { z } from 'zod';
import { RolePolicy } from '../auth/role.policy.js';
import { idParam, imageRef, moneyInput } from '../common/schemas.js';
import {
  CatalogRepository,
  UnknownCategoryError,
  type ProductInput,
} from './catalog.repository.js';

const categorySchema = z.strictObject({
  name: z.string().trim().min(1).max(40),
  sortOrder: z.number().int().min(0).max(255).default(0),
});
type CategoryBody = z.infer<typeof categorySchema>;
const updateCategorySchema = z
  .strictObject({
    name: categorySchema.shape.name,
    sortOrder: z.number().int().min(0).max(255),
  })
  .partial()
  .refine((b) => Object.keys(b).length > 0, 'Nothing to change');
type UpdateCategoryBody = z.infer<typeof updateCategorySchema>;

const productFields = {
  categoryId: z.number().int().positive(),
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(2000).nullable(),
  price: moneyInput,
  imageUrl: imageRef.nullable(),
  isAvailable: z.boolean(),
};
const createProductSchema = z.strictObject({
  ...productFields,
  description: productFields.description.optional(),
  imageUrl: productFields.imageUrl.optional(),
  isAvailable: productFields.isAvailable.default(true),
});
const updateProductSchema = z.strictObject(productFields).partial();
type CreateProductBody = z.infer<typeof createProductSchema>;
type UpdateProductBody = z.infer<typeof updateProductSchema>;

const productQuery = z.strictObject({
  categoryId: z.coerce.number().int().positive().optional(),
  available: z.stringbool().optional(),
  search: z.string().trim().min(1).max(100).optional(),
});
type ProductQuery = z.infer<typeof productQuery>;

const rethrowCategory = (error: unknown): never => {
  if (error instanceof UnknownCategoryError) {
    throw new BadRequestException('categoryId does not match a category');
  }
  throw error;
};

@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogRepository) {}

  // Menu (Home, Product, admin Products screens): open to everyone, signed in or not.

  @Public()
  @Get('categories')
  listCategories() {
    return this.catalog.listCategories();
  }

  @Public()
  @Get('products')
  listProducts(@Query({ schema: productQuery }) query: ProductQuery) {
    return this.catalog.listProducts(query);
  }

  @Public()
  @Get('products/:id')
  async getProduct(@Param('id', { schema: idParam }) id: number) {
    const product = await this.catalog.findProduct(id);
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  // Menu management (Add/Edit Product, availability toggle, delete): admins.

  @Can(RolePolicy, 'administer')
  @Post('categories')
  createCategory(@Body({ schema: categorySchema }) body: CategoryBody) {
    return this.catalog.createCategory(body.name, body.sortOrder);
  }

  @Can(RolePolicy, 'administer')
  @Patch('categories/:id')
  async updateCategory(
    @Param('id', { schema: idParam }) id: number,
    @Body({ schema: updateCategorySchema }) body: UpdateCategoryBody,
  ) {
    const category = await this.catalog.updateCategory(id, body);
    if (!category) throw new NotFoundException('Category not found');
    return category;
  }

  @Can(RolePolicy, 'administer')
  @Delete('categories/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteCategory(@Param('id', { schema: idParam }) id: number) {
    const result = await this.catalog.deleteCategory(id);
    if (result === 'missing') throw new NotFoundException('Category not found');
    if (result !== 'deleted') {
      const n = result.products;
      throw new ConflictException(
        `This category still has ${n} product${n === 1 ? '' : 's'}. Move ${n === 1 ? 'it' : 'them'} to another category or delete ${n === 1 ? 'it' : 'them'} first.`,
      );
    }
  }

  @Can(RolePolicy, 'administer')
  @Post('products')
  createProduct(
    @Body({ schema: createProductSchema }) body: CreateProductBody,
    @CurrentUser('id') adminId: number,
  ) {
    return this.catalog
      .createProduct(body as ProductInput, adminId)
      .catch(rethrowCategory);
  }

  @Can(RolePolicy, 'administer')
  @Patch('products/:id')
  async updateProduct(
    @Param('id', { schema: idParam }) id: number,
    @Body({ schema: updateProductSchema }) body: UpdateProductBody,
  ) {
    const product = await this.catalog
      .updateProduct(id, body)
      .catch(rethrowCategory);
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  @Can(RolePolicy, 'administer')
  @Delete('products/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteProduct(@Param('id', { schema: idParam }) id: number) {
    if (!(await this.catalog.softDeleteProduct(id))) {
      throw new NotFoundException('Product not found');
    }
  }
}
