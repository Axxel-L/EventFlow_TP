<?php

namespace App\Ticket;

use App\Entity\Registration;
use App\Message\GenerateTicket;
use App\Repository\RegistrationRepository;
use Symfony\Component\Mailer\MailerInterface;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;
use Symfony\Component\Mime\Email;
use Twig\Environment;

#[AsMessageHandler]
final class GenerateTicketHandler
{
    public function __construct(
        private readonly RegistrationRepository $registrations,
        private readonly TicketIssuer $tickets,
        private readonly TicketPdfGenerator $pdf,
        private readonly MailerInterface $mailer,
        private readonly Environment $twig,
    ) {
    }

    public function __invoke(GenerateTicket $message): void
    {
        $registration = $this->registrations->find($message->registrationId);

        if (null === $registration) {
            throw new \RuntimeException(sprintf('Inscription %d introuvable pour le billet.', $message->registrationId));
        }

        if (Registration::STATUS_CONFIRMED !== $registration->getStatus()) {
            throw new \RuntimeException(sprintf('Inscription %d non confirmée.', $message->registrationId));
        }

        $user = $registration->getUser();
        if (null === $user) {
            throw new \RuntimeException(sprintf('Participant introuvable pour l’inscription %d.', $message->registrationId));
        }

        $ticket = $this->tickets->create($registration);
        $event = $registration->getEvent();

        $email = (new Email())
            ->from('noreply@eventflow.test')
            ->to($user->getEmail())
            ->subject('Votre billet pour '.$event->getTitle())
            ->html($this->twig->render('ticket/email.html.twig', [
                'ticket' => $ticket,
                'registration' => $registration,
                'event' => $event,
            ]))
            ->attach($this->pdf->render($ticket), 'billet-'.$ticket->getUuid().'.pdf', 'application/pdf');

        $this->mailer->send($email);
    }
}
