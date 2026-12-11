<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiProperty;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use App\Repository\EventRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Seule entité métier du starter.
 * Inscriptions, paiements, billets : tout le reste est à construire (voir docs/tickets).
 */
#[ORM\Entity(repositoryClass: EventRepository::class)]
#[ApiResource(
    operations: [
        new GetCollection(security: "is_granted('ROLE_USER') or is_granted('ROLE_ADMIN')"),
        new Get(security: "is_granted('ROLE_USER') or is_granted('ROLE_ADMIN')"),
        new Post(security: "is_granted('ROLE_ADMIN')"),
        new Patch(security: "is_granted('ROLE_ADMIN')"),
        new Delete(security: "is_granted('ROLE_ADMIN')"),
    ],
    order: ['startsAt' => 'ASC'],
)]
class Event
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    #[Groups(['registration:read'])]
    private ?int $id = null;

    #[ORM\Column(length: 255)]
    #[Assert\NotBlank]
    #[Assert\Length(max: 255)]
    #[Groups(['registration:read'])]
    private string $title = '';

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    #[Groups(['registration:read'])]
    private ?string $description = null;

    #[ORM\Column]
    #[Assert\NotNull]
    #[Groups(['registration:read'])]
    private ?\DateTimeImmutable $startsAt = null;

    #[ORM\Column(length: 255)]
    #[Assert\NotBlank]
    #[Groups(['registration:read'])]
    private string $location = '';

    /** Prix en centimes. 0 signifie gratuit : aucun passage par Stripe. */
    #[ORM\Column(options: ['default' => 0])]
    #[Assert\PositiveOrZero]
    #[Groups(['registration:read'])]
    private int $priceCents = 0;

    /** Nombre maximum de participants (la « jauge »). */
    #[ORM\Column]
    #[Assert\Positive]
    #[Groups(['registration:read'])]
    private int $capacity = 50;

    /** Places restantes, maintenues à jour dans la même transaction que l'inscription. */
    #[ORM\Column]
    #[Assert\PositiveOrZero]
    #[Groups(['registration:read'])]
    #[ApiProperty(writable: false)]
    private int $remainingPlaces = 50;

    #[ORM\Column(length: 255, nullable: true)]
    #[Groups(['registration:read'])]
    private ?string $artistSlug = null;

    #[ORM\Column(length: 255, nullable: true)]
    #[Groups(['registration:read'])]
    private ?string $artistRealName = null;

    #[ORM\Column(length: 255, nullable: true)]
    #[Groups(['registration:read'])]
    private ?string $artistOrigin = null;

    #[ORM\Column(length: 255, nullable: true)]
    #[Groups(['registration:read'])]
    private ?string $artistGenre = null;

    #[ORM\Column(nullable: true)]
    #[Groups(['registration:read'])]
    private ?int $artistSince = null;

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    #[Groups(['registration:read'])]
    private ?string $artistBio = null;

    /** @var list<string>|null */
    #[ORM\Column(type: Types::JSON, nullable: true)]
    #[Groups(['registration:read'])]
    private ?array $artistHits = null;

    #[ORM\Column(length: 255, nullable: true)]
    #[Groups(['registration:read'])]
    private ?string $artistPhoto = null;

    #[ORM\Column(length: 255, nullable: true)]
    #[Groups(['registration:read'])]
    private ?string $artistPhotoPosition = null;

    #[ORM\Column(length: 255, nullable: true)]
    #[Groups(['registration:read'])]
    private ?string $artistPhotoCredit = null;

    #[ORM\Column(length: 255, nullable: true)]
    #[Groups(['registration:read'])]
    private ?string $artistPhotoCreditUrl = null;

    #[ORM\Column(length: 32, nullable: true)]
    #[Groups(['registration:read'])]
    private ?string $artistHue = null;

    #[ORM\Column(length: 255, nullable: true)]
    #[Groups(['registration:read'])]
    private ?string $bannerImage = null;

    #[ORM\Column(length: 255, nullable: true)]
    #[Groups(['registration:read'])]
    private ?string $bannerPosition = null;

    #[ORM\Column(length: 255, nullable: true)]
    #[Groups(['registration:read'])]
    private ?string $tour = null;

    #[ORM\Column(length: 255, nullable: true)]
    #[Groups(['registration:read'])]
    private ?string $city = null;

    #[ORM\Column(length: 255, nullable: true)]
    #[Groups(['registration:read'])]
    private ?string $venueAddress = null;

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getTitle(): string
    {
        return $this->title;
    }

    public function setTitle(string $title): static
    {
        $this->title = $title;

        return $this;
    }

    public function getDescription(): ?string
    {
        return $this->description;
    }

    public function setDescription(?string $description): static
    {
        $this->description = $description;

        return $this;
    }

    public function getStartsAt(): ?\DateTimeImmutable
    {
        return $this->startsAt;
    }

    public function setStartsAt(\DateTimeImmutable $startsAt): static
    {
        $this->startsAt = $startsAt;

        return $this;
    }

    public function getLocation(): string
    {
        return $this->location;
    }

    public function setLocation(string $location): static
    {
        $this->location = $location;

        return $this;
    }

    public function getPriceCents(): int
    {
        return $this->priceCents;
    }

    public function setPriceCents(int $priceCents): static
    {
        $this->priceCents = $priceCents;

        return $this;
    }

    public function getCapacity(): int
    {
        return $this->capacity;
    }

    public function setCapacity(int $capacity): static
    {
        $this->remainingPlaces = max(0, $this->remainingPlaces + $capacity - $this->capacity);
        $this->capacity = $capacity;

        return $this;
    }

    public function getArtistSlug(): ?string
    {
        return $this->artistSlug;
    }

    public function setArtistSlug(?string $artistSlug): static
    {
        $this->artistSlug = $artistSlug;

        return $this;
    }

    public function getArtistRealName(): ?string
    {
        return $this->artistRealName;
    }

    public function setArtistRealName(?string $artistRealName): static
    {
        $this->artistRealName = $artistRealName;

        return $this;
    }

    public function getArtistOrigin(): ?string
    {
        return $this->artistOrigin;
    }

    public function setArtistOrigin(?string $artistOrigin): static
    {
        $this->artistOrigin = $artistOrigin;

        return $this;
    }

    public function getArtistGenre(): ?string
    {
        return $this->artistGenre;
    }

    public function setArtistGenre(?string $artistGenre): static
    {
        $this->artistGenre = $artistGenre;

        return $this;
    }

    public function getArtistSince(): ?int
    {
        return $this->artistSince;
    }

    public function setArtistSince(?int $artistSince): static
    {
        $this->artistSince = $artistSince;

        return $this;
    }

    public function getArtistBio(): ?string
    {
        return $this->artistBio;
    }

    public function setArtistBio(?string $artistBio): static
    {
        $this->artistBio = $artistBio;

        return $this;
    }

    /** @return list<string>|null */
    public function getArtistHits(): ?array
    {
        return $this->artistHits;
    }

    /** @param list<string>|null $artistHits */
    public function setArtistHits(?array $artistHits): static
    {
        $this->artistHits = $artistHits;

        return $this;
    }

    public function getArtistPhoto(): ?string
    {
        return $this->artistPhoto;
    }

    public function setArtistPhoto(?string $artistPhoto): static
    {
        $this->artistPhoto = $artistPhoto;

        return $this;
    }

    public function getArtistPhotoPosition(): ?string
    {
        return $this->artistPhotoPosition;
    }

    public function setArtistPhotoPosition(?string $artistPhotoPosition): static
    {
        $this->artistPhotoPosition = $artistPhotoPosition;

        return $this;
    }

    public function getArtistPhotoCredit(): ?string
    {
        return $this->artistPhotoCredit;
    }

    public function setArtistPhotoCredit(?string $artistPhotoCredit): static
    {
        $this->artistPhotoCredit = $artistPhotoCredit;

        return $this;
    }

    public function getArtistPhotoCreditUrl(): ?string
    {
        return $this->artistPhotoCreditUrl;
    }

    public function setArtistPhotoCreditUrl(?string $artistPhotoCreditUrl): static
    {
        $this->artistPhotoCreditUrl = $artistPhotoCreditUrl;

        return $this;
    }

    public function getArtistHue(): ?string
    {
        return $this->artistHue;
    }

    public function setArtistHue(?string $artistHue): static
    {
        $this->artistHue = $artistHue;

        return $this;
    }

    public function getBannerImage(): ?string
    {
        return $this->bannerImage;
    }

    public function setBannerImage(?string $bannerImage): static
    {
        $this->bannerImage = $bannerImage;

        return $this;
    }

    public function getBannerPosition(): ?string
    {
        return $this->bannerPosition;
    }

    public function setBannerPosition(?string $bannerPosition): static
    {
        $this->bannerPosition = $bannerPosition;

        return $this;
    }

    public function getTour(): ?string
    {
        return $this->tour;
    }

    public function setTour(?string $tour): static
    {
        $this->tour = $tour;

        return $this;
    }

    public function getCity(): ?string
    {
        return $this->city;
    }

    public function setCity(?string $city): static
    {
        $this->city = $city;

        return $this;
    }

    public function getVenueAddress(): ?string
    {
        return $this->venueAddress;
    }

    public function setVenueAddress(?string $venueAddress): static
    {
        $this->venueAddress = $venueAddress;

        return $this;
    }

    public function getRemainingPlaces(): int
    {
        return $this->remainingPlaces;
    }

    public function setRemainingPlaces(int $remainingPlaces): static
    {
        $this->remainingPlaces = max(0, min($this->capacity, $remainingPlaces));

        return $this;
    }

    public function decrementRemainingPlaces(): static
    {
        if ($this->remainingPlaces > 0) {
            --$this->remainingPlaces;
        }

        return $this;
    }

    public function incrementRemainingPlaces(): static
    {
        if ($this->remainingPlaces < $this->capacity) {
            ++$this->remainingPlaces;
        }

        return $this;
    }
}
