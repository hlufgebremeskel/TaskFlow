import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';

export interface CreateUserInput {
  fullName: string;
  email: string;
  passwordHash: string;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  async findById(id: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { id } });
  }

  async findByEmail(email: string): Promise<User | null> {
    const normalizedEmail = email.trim().toLowerCase();
    return this.usersRepository.findOne({ where: { email: normalizedEmail } });
  }

  /**
   * Explicitly includes the bcrypt password hash column for login verification.
   * Never return the raw result directly without serialization stripping.
   */
  async findByEmailWithPassword(email: string): Promise<User | null> {
    const normalizedEmail = email.trim().toLowerCase();
    return this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.password')
      .where('user.email = :email', { email: normalizedEmail })
      .getOne();
  }

  async create(data: CreateUserInput): Promise<User> {
    const user = this.usersRepository.create({
      fullName: data.fullName.trim(),
      email: data.email.trim().toLowerCase(),
      password: data.passwordHash,
    });
    return this.usersRepository.save(user);
  }
}
