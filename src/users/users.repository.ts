import { ConflictException, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, inArray } from 'drizzle-orm';
import {
  affectedRows,
  isUniqueViolation,
  type Database,
} from '../database/database.js';
import { users, type Role } from '../database/schema.js';

/** A user as the rest of the app sees it: never carries the password hash. */
export interface AuthUser {
  id: number;
  role: Role;
  fullName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  employeeCode: string | null;
  shiftLabel: string | null;
  isActive: boolean;
  createdAt: Date;
}

const publicColumns = {
  id: users.id,
  role: users.role,
  fullName: users.fullName,
  email: users.email,
  phone: users.phone,
  avatarUrl: users.avatarUrl,
  employeeCode: users.employeeCode,
  shiftLabel: users.shiftLabel,
  isActive: users.isActive,
  createdAt: users.createdAt,
};

export interface NewUser {
  role: Role;
  fullName: string;
  email: string;
  phone?: string | null;
  passwordHash: string;
  employeeCode?: string | null;
  shiftLabel?: string | null;
}

export type UserChanges = Partial<
  Pick<
    AuthUser,
    | 'fullName'
    | 'email'
    | 'phone'
    | 'avatarUrl'
    | 'employeeCode'
    | 'shiftLabel'
    | 'isActive'
  >
>;

@Injectable()
export class UsersRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /** The user, if the account exists and is active. Runs on every authenticated request. */
  async findActiveById(id: number): Promise<AuthUser | null> {
    const [user] = await this.db
      .select(publicColumns)
      .from(users)
      .where(and(eq(users.id, id), eq(users.isActive, true)))
      .limit(1);
    return user ?? null;
  }

  async findById(id: number): Promise<AuthUser | null> {
    const [user] = await this.db
      .select(publicColumns)
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return user ?? null;
  }

  /** For sign-in only: the hash never leaves the auth module. */
  async findCredentialsByEmail(email: string) {
    const [row] = await this.db
      .select({ ...publicColumns, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (!row) return null;
    const { passwordHash, ...user } = row;
    return { user, passwordHash };
  }

  async findPasswordHash(id: number): Promise<string | null> {
    const [row] = await this.db
      .select({ passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return row?.passwordHash ?? null;
  }

  /** Inserts; a taken email or employee code is a 409 (the unique index decides, not a lookup). */
  async create(user: NewUser): Promise<AuthUser> {
    try {
      const [{ id }] = await this.db.insert(users).values(user).$returningId();
      return (await this.findById(id))!;
    } catch (error) {
      throw mapUniqueViolation(error);
    }
  }

  /** Null when there's no such user (in the given roles). */
  async update(
    id: number,
    changes: UserChanges,
    roles?: Role[],
  ): Promise<AuthUser | null> {
    if (Object.keys(changes).length > 0) {
      try {
        const result = await this.db
          .update(users)
          .set(changes)
          .where(
            and(
              eq(users.id, id),
              roles ? inArray(users.role, roles) : undefined,
            ),
          );
        if (affectedRows(result) === 0) return null;
      } catch (error) {
        throw mapUniqueViolation(error);
      }
    }
    const user = await this.findById(id);
    return user && (!roles || roles.includes(user.role)) ? user : null;
  }

  async updatePasswordHash(id: number, passwordHash: string): Promise<void> {
    await this.db.update(users).set({ passwordHash }).where(eq(users.id, id));
  }

  listByRoles(roles: Role[]): Promise<AuthUser[]> {
    return this.db
      .select(publicColumns)
      .from(users)
      .where(inArray(users.role, roles))
      .orderBy(asc(users.fullName));
  }
}

function mapUniqueViolation(error: unknown) {
  if (!isUniqueViolation(error)) return error;
  const text = String(
    (error as { cause?: { message?: string } }).cause?.message ?? error,
  );
  return new ConflictException(
    text.includes('uq_users_employee_code')
      ? 'Employee code is already in use'
      : 'Email is already registered',
  );
}
