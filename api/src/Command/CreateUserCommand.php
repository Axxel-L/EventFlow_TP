<?php

namespace App\Command;

use App\Entity\User;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\Argument;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

/**
 * Crée un utilisateur de démonstration. Idempotent : relançable sans doublon.
 */
#[AsCommand(name: 'app:user:create', description: 'Crée un utilisateur de démonstration')]
final class CreateUserCommand
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly UserPasswordHasherInterface $hasher,
    ) {
    }

    public function __invoke(
        OutputInterface $output,
        #[Argument] string $email,
        #[Argument] string $password = 'password',
    ): int {
        if (null !== $this->em->getRepository(User::class)->findOneBy(['email' => $email])) {
            $output->writeln("Utilisateur déjà présent : $email");

            return Command::SUCCESS;
        }

        $user = (new User($email))->setRoles(['ROLE_USER']);
        $user->setPassword($this->hasher->hashPassword($user, $password));
        $this->em->persist($user);
        $this->em->flush();
        $output->writeln("Utilisateur créé : $email");

        return Command::SUCCESS;
    }
}
