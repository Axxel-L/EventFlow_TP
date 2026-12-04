<?php

namespace App\Ticket;

use App\Entity\Ticket;
use Dompdf\Dompdf;
use Dompdf\Options;
use Endroid\QrCode\QrCode;
use Endroid\QrCode\Writer\PngWriter;
use Twig\Environment;

final class TicketPdfGenerator
{
    public function __construct(
        private readonly Environment $twig,
    ) {
    }

    public function render(Ticket $ticket): string
    {
        $registration = $ticket->getRegistration();
        $event = $registration->getEvent();
        $qrCode = (new PngWriter())->write(new QrCode($ticket->getUuid()));

        $html = $this->twig->render('ticket/pdf.html.twig', [
            'ticket' => $ticket,
            'registration' => $registration,
            'event' => $event,
            'qrCodeDataUri' => $qrCode->getDataUri(),
        ]);

        $options = new Options();
        $options->setDefaultFont('DejaVu Sans');
        $options->set('isRemoteEnabled', false);

        $dompdf = new Dompdf($options);
        $dompdf->loadHtml($html, 'UTF-8');
        $dompdf->setPaper('A4');
        $dompdf->render();

        return $dompdf->output();
    }
}
