<?php

namespace App\Controller;

use App\Entity\Registration;
use App\Entity\User;
use App\Repository\RegistrationRepository;
use App\Repository\TicketRepository;
use App\Ticket\TicketPdfGenerator;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

final class TicketDownloadController
{
    public function __construct(
        private readonly Security $security,
        private readonly RegistrationRepository $registrations,
        private readonly TicketRepository $tickets,
        private readonly TicketPdfGenerator $pdf,
    ) {
    }

    #[Route('/api/me/registrations/{id}/ticket', name: 'ticket_download', methods: ['GET'], requirements: ['id' => '\d+'])]
    #[IsGranted('ROLE_USER')]
    public function __invoke(int $id): Response
    {
        $user = $this->security->getUser();

        if (!$user instanceof User) {
            throw new AccessDeniedHttpException();
        }

        $registration = $this->registrations->find($id);

        if (null === $registration) {
            throw new NotFoundHttpException('Inscription introuvable.');
        }

        if ($registration->getUser() !== $user) {
            throw new AccessDeniedHttpException('Vous ne pouvez pas télécharger ce billet.');
        }

        if (Registration::STATUS_CONFIRMED !== $registration->getStatus()) {
            throw new ConflictHttpException('Le billet n’est pas encore disponible.');
        }

        $ticket = $this->tickets->findOneByRegistration($registration);

        if (null === $ticket) {
            throw new NotFoundHttpException('Billet introuvable.');
        }

        return new Response($this->pdf->render($ticket), Response::HTTP_OK, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => sprintf('attachment; filename="billet-%s.pdf"', $ticket->getUuid()),
        ]);
    }
}
