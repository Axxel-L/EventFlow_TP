<?php

namespace App\Tests\Entity;

use App\Entity\User;
use PHPUnit\Framework\TestCase;

final class UserTest extends TestCase
{
    public function testRolesAreExplicit(): void
    {
        $scanner = (new User('scanner@eventflow.test'))->setRoles(['ROLE_SCANNER']);
        $participant = (new User('user@eventflow.test'))->setRoles(['ROLE_USER']);
        $admin = (new User('admin@eventflow.test'))->setRoles(['ROLE_ADMIN', 'ROLE_USER']);

        self::assertSame(['ROLE_SCANNER'], $scanner->getRoles());
        self::assertFalse($scanner->hasRole('ROLE_USER'));
        self::assertTrue($participant->hasRole('ROLE_USER'));
        self::assertSame(['ROLE_ADMIN', 'ROLE_USER'], $admin->getRoles());
    }

    public function testDuplicateRolesAreRemoved(): void
    {
        $user = (new User('user@eventflow.test'))->setRoles(['ROLE_USER', 'ROLE_USER', 'ROLE_ADMIN']);

        self::assertSame(['ROLE_USER', 'ROLE_ADMIN'], $user->getRoles());
    }
}
