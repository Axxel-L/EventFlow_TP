<?php

namespace App\Entity;

use App\Repository\TicketRepository;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Uid\Uuid;

#[ORM\Entity(repositoryClass: TicketRepository::class)]
#[ORM\Table(name: 'ticket')]
#[ORM\UniqueConstraint(name: 'uniq_ticket_uuid', columns: ['uuid'])]
#[ORM\UniqueConstraint(name: 'uniq_ticket_registration', columns: ['registration_id'])]
class Ticket
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    private ?int $id = null;

    #[ORM\Column(length: 36)]
    private string $uuid;

    #[ORM\OneToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private Registration $registration;

    #[ORM\Column]
    private \DateTimeImmutable $createdAt;

    #[ORM\Column(nullable: true)]
    private ?\DateTimeImmutable $checkedInAt = null;

    #[ORM\Column(nullable: true)]
    private ?\DateTimeImmutable $checkInRecordedAt = null;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: true, onDelete: 'SET NULL')]
    private ?User $checkedInBy = null;

    #[ORM\Column(length: 36, nullable: true)]
    private ?string $checkInScanId = null;

    public function __construct(Registration $registration)
    {
        $this->registration = $registration;
        $this->uuid = Uuid::v4()->toRfc4122();
        $this->createdAt = new \DateTimeImmutable();
    }

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getUuid(): string
    {
        return $this->uuid;
    }

    public function getRegistration(): Registration
    {
        return $this->registration;
    }

    public function getCreatedAt(): \DateTimeImmutable
    {
        return $this->createdAt;
    }

    public function isCheckedIn(): bool
    {
        return null !== $this->checkedInAt;
    }

    public function getCheckedInAt(): ?\DateTimeImmutable
    {
        return $this->checkedInAt;
    }

    public function setCheckedInAt(?\DateTimeImmutable $checkedInAt): static
    {
        $this->checkedInAt = $checkedInAt;

        return $this;
    }

    public function getCheckInRecordedAt(): ?\DateTimeImmutable
    {
        return $this->checkInRecordedAt;
    }

    public function setCheckInRecordedAt(?\DateTimeImmutable $checkInRecordedAt): static
    {
        $this->checkInRecordedAt = $checkInRecordedAt;

        return $this;
    }

    public function getCheckedInBy(): ?User
    {
        return $this->checkedInBy;
    }

    public function setCheckedInBy(?User $checkedInBy): static
    {
        $this->checkedInBy = $checkedInBy;

        return $this;
    }

    public function getCheckInScanId(): ?string
    {
        return $this->checkInScanId;
    }

    public function setCheckInScanId(?string $checkInScanId): static
    {
        $this->checkInScanId = $checkInScanId;

        return $this;
    }
}
