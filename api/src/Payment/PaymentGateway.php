<?php

namespace App\Payment;

use App\Entity\Registration;

interface PaymentGateway
{
    /**
     * @throws \RuntimeException quand le prestataire est injoignable ou mal configuré
     */
    public function createCheckoutSession(Registration $registration): CheckoutSession;
}
