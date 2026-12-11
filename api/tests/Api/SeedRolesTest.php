<?php

namespace App\Tests\Api;

use App\Command\SeedCommand;
use App\Entity\User;
use Symfony\Component\Console\Output\BufferedOutput;

final class SeedRolesTest extends ApiTestCase
{
    public function testSeedCreatesAndCorrectsExplicitRoles(): void
    {
        $this->createUser('user@eventflow.test', 'password', []);
        $admin = $this->createUser('admin@eventflow.test', 'password', ['ROLE_ADMIN']);
        $this->createUser('scanner@eventflow.test', 'password', ['ROLE_SCANNER', 'ROLE_USER']);
        $adminPassword = $admin->getPassword();

        self::getContainer()->get(SeedCommand::class)(new BufferedOutput());
        $this->em->clear();

        $repository = $this->em->getRepository(User::class);
        $user = $repository->findOneBy(['email' => 'user@eventflow.test']);
        $admin = $repository->findOneBy(['email' => 'admin@eventflow.test']);
        $scanner = $repository->findOneBy(['email' => 'scanner@eventflow.test']);

        self::assertSame(['ROLE_USER'], $user?->getRoles());
        self::assertSame(['ROLE_ADMIN', 'ROLE_USER'], $admin?->getRoles());
        self::assertSame(['ROLE_SCANNER'], $scanner?->getRoles());
        self::assertSame($adminPassword, $admin?->getPassword());
    }
}
