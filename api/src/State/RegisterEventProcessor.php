<?php

namespace App\State;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Registration;
use App\Entity\User;
use App\Payment\PaymentGateway;
use App\Service\RegistrationService;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Log\LoggerInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpKernel\Exception\ServiceUnavailableHttpException;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;

/**
 * @implements ProcessorInterface<null, Registration>
 */
final class RegisterEventProcessor implements ProcessorInterface
{
    public function __construct(
        private readonly RegistrationService $registrations,
        private readonly PaymentGateway $gateway,
        private readonly EntityManagerInterface $em,
        private readonly LoggerInterface $logger,
        private readonly Security $security,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Registration
    {
        $user = $this->security->getUser();

        if (!$user instanceof User) {
            throw new AccessDeniedException();
        }

        $registration = $this->registrations->register((int) $uriVariables['eventId'], $user);

        if (!$registration->isPendingPayment()) {
            return $registration;
        }

        try {
            $session = $this->gateway->createCheckoutSession($registration);
        } catch (\RuntimeException $exception) {
            $this->logger->warning('Création de session Stripe impossible.', ['exception' => $exception]);

            if (null === $registration->getStripeCheckoutSessionId()) {
                try {
                    $this->registrations->cancel((int) $uriVariables['eventId'], $user);
                } catch (\Throwable $cleanupException) {
                    $this->logger->error('Nettoyage de l’inscription en attente impossible.', ['exception' => $cleanupException]);
                }
            }

            throw new ServiceUnavailableHttpException(null, 'Le paiement est momentanément indisponible. Vous pouvez réessayer dans quelques instants.');
        }

        $registration
            ->setStripeCheckoutSessionId($session->id)
            ->setExpiresAt($session->expiresAt);
        $this->em->flush();
        $registration->setCheckoutUrl($session->url);

        return $registration;
    }
}
