<?php

namespace App\Command;

use App\Service\RegistrationService;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Output\OutputInterface;

#[AsCommand(
    name: 'app:registrations:expire',
    description: 'Libère les places des inscriptions en attente de paiement expirées',
)]
final class ExpirePendingRegistrationsCommand
{
    public function __construct(
        private readonly RegistrationService $registrations,
    ) {
    }

    public function __invoke(OutputInterface $output): int
    {
        $count = $this->registrations->expirePending();

        $output->writeln(sprintf('%d inscription(s) en attente expirée(s).', $count));

        return Command::SUCCESS;
    }
}
