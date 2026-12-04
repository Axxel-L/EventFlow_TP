<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Link;
use ApiPlatform\Metadata\Post;
use App\Repository\RegistrationRepository;
use App\State\CancelEventRegistrationProcessor;
use App\State\RegisterEventProcessor;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;

#[ORM\Entity(repositoryClass: RegistrationRepository::class)]
#[ORM\Table(name: 'registration')]
#[ORM\UniqueConstraint(name: 'uniq_registration_user_event', columns: ['user_id', 'event_id'])]
#[ApiResource(
    operations: [
        new GetCollection(
            uriTemplate: '/me/registrations',
            security: "is_granted('ROLE_USER')",
            normalizationContext: ['groups' => ['registration:read']],
        ),
        new Get(
            security: "is_granted('ROLE_USER') and object.getUser() == user",
            normalizationContext: ['groups' => ['registration:read']],
        ),
        new Post(
            uriTemplate: '/events/{eventId}/registrations',
            uriVariables: ['eventId' => new Link(parameterName: 'eventId', fromClass: Event::class, identifiers: ['id'], toProperty: 'event')],
            processor: RegisterEventProcessor::class,
            read: false,
            input: false,
            deserialize: false,
            validate: false,
            status: 201,
            security: "is_granted('ROLE_USER')",
            normalizationContext: ['groups' => ['registration:read']],
        ),
        new Delete(
            uriTemplate: '/events/{eventId}/registrations',
            uriVariables: ['eventId' => new Link(parameterName: 'eventId', fromClass: Event::class, identifiers: ['id'], toProperty: 'event')],
            processor: CancelEventRegistrationProcessor::class,
            read: false,
            input: false,
            output: false,
            deserialize: false,
            validate: false,
            status: 204,
            security: "is_granted('ROLE_USER')",
        ),
    ],
)]
class Registration
{
    public const STATUS_CONFIRMED = 'confirmed';
    public const STATUS_PENDING_PAYMENT = 'pending_payment';

    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    #[Groups(['registration:read'])]
    private ?int $id = null;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private ?User $user = null;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    #[Groups(['registration:read'])]
    private ?Event $event = null;

    #[ORM\Column(length: 20)]
    #[Groups(['registration:read'])]
    private string $status = self::STATUS_CONFIRMED;

    #[ORM\Column]
    #[Groups(['registration:read'])]
    private \DateTimeImmutable $createdAt;

    #[ORM\Column(length: 255, nullable: true)]
    private ?string $stripeCheckoutSessionId = null;

    #[ORM\Column(nullable: true)]
    private ?\DateTimeImmutable $expiresAt = null;

    #[ORM\Column(nullable: true)]
    #[Groups(['registration:read'])]
    private ?\DateTimeImmutable $paidAt = null;

    private ?string $checkoutUrl = null;

    public function __construct()
    {
        $this->createdAt = new \DateTimeImmutable();
    }

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getUser(): ?User
    {
        return $this->user;
    }

    public function setUser(User $user): static
    {
        $this->user = $user;

        return $this;
    }

    public function getEvent(): ?Event
    {
        return $this->event;
    }

    public function setEvent(Event $event): static
    {
        $this->event = $event;

        return $this;
    }

    #[Groups(['registration:read'])]
    public function getEventId(): ?int
    {
        return $this->event?->getId();
    }

    public function getStatus(): string
    {
        return $this->status;
    }

    public function setStatus(string $status): static
    {
        $this->status = $status;

        return $this;
    }

    public function getCreatedAt(): \DateTimeImmutable
    {
        return $this->createdAt;
    }

    public function isPendingPayment(): bool
    {
        return self::STATUS_PENDING_PAYMENT === $this->status;
    }

    public function getStripeCheckoutSessionId(): ?string
    {
        return $this->stripeCheckoutSessionId;
    }

    public function setStripeCheckoutSessionId(?string $stripeCheckoutSessionId): static
    {
        $this->stripeCheckoutSessionId = $stripeCheckoutSessionId;

        return $this;
    }

    public function getExpiresAt(): ?\DateTimeImmutable
    {
        return $this->expiresAt;
    }

    public function setExpiresAt(?\DateTimeImmutable $expiresAt): static
    {
        $this->expiresAt = $expiresAt;

        return $this;
    }

    public function getPaidAt(): ?\DateTimeImmutable
    {
        return $this->paidAt;
    }

    public function setPaidAt(?\DateTimeImmutable $paidAt): static
    {
        $this->paidAt = $paidAt;

        return $this;
    }

    #[Groups(['registration:read'])]
    public function getCheckoutUrl(): ?string
    {
        return $this->checkoutUrl;
    }

    public function setCheckoutUrl(?string $checkoutUrl): static
    {
        $this->checkoutUrl = $checkoutUrl;

        return $this;
    }
}
