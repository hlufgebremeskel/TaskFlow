import { ApiProperty } from '@nestjs/swagger';

export class UserProfileDto {
  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  id!: string;

  @ApiProperty({ example: 'Alex Morgan' })
  fullName!: string;

  @ApiProperty({ example: 'alex.morgan@taskflow.dev' })
  email!: string;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}

export class AuthResponseDto {
  @ApiProperty({ type: UserProfileDto })
  user!: UserProfileDto;

  @ApiProperty({
    description:
      'CSRF token to attach in X-CSRF-Token header on state-changing browser requests',
  })
  csrfToken!: string;
}

export class ProfileResponseDto {
  @ApiProperty({ type: UserProfileDto })
  user!: UserProfileDto;
}

export class CsrfResponseDto {
  @ApiProperty()
  csrfToken!: string;
}

export class MessageResponseDto {
  @ApiProperty({ example: 'Logged out successfully' })
  message!: string;
}
