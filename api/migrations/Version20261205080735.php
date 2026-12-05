<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261205080735 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Concerts : métadonnées artiste, salle et visuels';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE event ADD artist_slug VARCHAR(255) DEFAULT NULL');
        $this->addSql('ALTER TABLE event ADD artist_real_name VARCHAR(255) DEFAULT NULL');
        $this->addSql('ALTER TABLE event ADD artist_origin VARCHAR(255) DEFAULT NULL');
        $this->addSql('ALTER TABLE event ADD artist_genre VARCHAR(255) DEFAULT NULL');
        $this->addSql('ALTER TABLE event ADD artist_since INT DEFAULT NULL');
        $this->addSql('ALTER TABLE event ADD artist_bio TEXT DEFAULT NULL');
        $this->addSql('ALTER TABLE event ADD artist_hits JSON DEFAULT NULL');
        $this->addSql('ALTER TABLE event ADD artist_photo VARCHAR(255) DEFAULT NULL');
        $this->addSql('ALTER TABLE event ADD artist_photo_position VARCHAR(255) DEFAULT NULL');
        $this->addSql('ALTER TABLE event ADD artist_photo_credit VARCHAR(255) DEFAULT NULL');
        $this->addSql('ALTER TABLE event ADD artist_photo_credit_url VARCHAR(255) DEFAULT NULL');
        $this->addSql('ALTER TABLE event ADD artist_hue VARCHAR(32) DEFAULT NULL');
        $this->addSql('ALTER TABLE event ADD banner_image VARCHAR(255) DEFAULT NULL');
        $this->addSql('ALTER TABLE event ADD banner_position VARCHAR(255) DEFAULT NULL');
        $this->addSql('ALTER TABLE event ADD tour VARCHAR(255) DEFAULT NULL');
        $this->addSql('ALTER TABLE event ADD city VARCHAR(255) DEFAULT NULL');
        $this->addSql('ALTER TABLE event ADD venue_address VARCHAR(255) DEFAULT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE event DROP artist_slug');
        $this->addSql('ALTER TABLE event DROP artist_real_name');
        $this->addSql('ALTER TABLE event DROP artist_origin');
        $this->addSql('ALTER TABLE event DROP artist_genre');
        $this->addSql('ALTER TABLE event DROP artist_since');
        $this->addSql('ALTER TABLE event DROP artist_bio');
        $this->addSql('ALTER TABLE event DROP artist_hits');
        $this->addSql('ALTER TABLE event DROP artist_photo');
        $this->addSql('ALTER TABLE event DROP artist_photo_position');
        $this->addSql('ALTER TABLE event DROP artist_photo_credit');
        $this->addSql('ALTER TABLE event DROP artist_photo_credit_url');
        $this->addSql('ALTER TABLE event DROP artist_hue');
        $this->addSql('ALTER TABLE event DROP banner_image');
        $this->addSql('ALTER TABLE event DROP banner_position');
        $this->addSql('ALTER TABLE event DROP tour');
        $this->addSql('ALTER TABLE event DROP city');
        $this->addSql('ALTER TABLE event DROP venue_address');
    }
}
