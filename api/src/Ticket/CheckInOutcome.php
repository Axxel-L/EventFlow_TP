<?php

namespace App\Ticket;

enum CheckInOutcome: string
{
    case Valid = 'valid';
    case AlreadyUsed = 'already_used';
    case Unknown = 'unknown';
}
