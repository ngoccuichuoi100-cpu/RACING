const GAME_WIDTH = 520;
const GAME_HEIGHT = 600;
const SIDEWALK_WIDTH = 60;
const ROAD_WIDTH = GAME_WIDTH - (SIDEWALK_WIDTH * 2);
const LANE_COUNT = 4;
const LANE_WIDTH = ROAD_WIDTH / LANE_COUNT;
const ROAD_LEFT = SIDEWALK_WIDTH;
const ROAD_RIGHT = SIDEWALK_WIDTH + ROAD_WIDTH;
const LANE_POSITIONS = Array.from(
    { length: LANE_COUNT },
    (_, index) => ROAD_LEFT + (LANE_WIDTH * index) + (LANE_WIDTH / 2)
);
const LANE_DIRECTIONS = ['opposite', 'opposite', 'same', 'same'];
const OBSTACLE_DIRECTION_SPEED = {
    opposite: 1,
    same: 1
};

const BASE_GAME_SPEED = 300;
const MAX_GAME_SPEED = 720;
const SPEED_GAIN_PER_METER = 0.22;
const SPEED_GAIN_PER_TIER = 18;

const BASE_SPAWN_DELAY = 980;
const MIN_SPAWN_DELAY = 390;
const SPAWN_DELAY_GAIN_PER_METER = 0.22;
const SPAWN_DELAY_GAIN_PER_TIER = 45;

const BASE_LANE_MOVE_EASE = 0.24;
const MAX_LANE_MOVE_EASE = 0.42;
const LANE_EASE_GAIN_PER_METER = 0.00012;

const DIFFICULTY_STEP_DISTANCE = 500;
const FIRST_ANNOUNCEMENT_DISTANCE = 500;
const ANNOUNCEMENT_DURATION = 1500;

const PLAYER_VERTICAL_SPEED = 280;
const PLAYER_MIN_Y = 120;
const PLAYER_MAX_Y = 530;

const OBSTACLE_BASE_SPEED_MULTIPLIER = 1.15;
const OBSTACLE_MIN_SPEED_MULTIPLIER = 0.6;
const OBSTACLE_MAX_SPEED_MULTIPLIER = 2.25;
const OBSTACLE_SPEED_CHANGE_MIN = 450;
const OBSTACLE_SPEED_CHANGE_MAX = 1200;
const MENU_DEPTH = 100;
const INTERSECTION_SPAWN_DELAY = 7000;
const INTERSECTION_START_Y = -90;
const INTERSECTION_CLEAR_DISTANCE = 125;
const TREE_ROW_SPACING = 145;
const TREE_ROW_X_OFFSET = 30;
const TREE_ROW_REFILL_MIN_COUNT = 8;
const PEDESTRIAN_SPAWN_DELAY = 900;
const PEDESTRIAN_MAX_COUNT = 12;
const PEDESTRIAN_CLEAR_DISTANCE = 52;
const PEDESTRIAN_EDGE_OFFSET = 13;
const PEDESTRIAN_SCROLL_MULTIPLIER = 0.96;
const PEDESTRIAN_WALK_MIN_SPEED = 18;
const PEDESTRIAN_WALK_MAX_SPEED = 42;
const PEDESTRIAN_WALK_SWAY = 2;
const PEDESTRIAN_WALK_ANGLE = 5;
const PEDESTRIAN_WALK_SPEED = 0.006;
const PEDESTRIAN_INTERSECTION_TRIGGER = 72;
const PEDESTRIAN_CROSS_SPEED = 240;
const PEDESTRIAN_CROSS_CHANCE = 0.6;
const FUEL_MAX = 100;
const FUEL_START = FUEL_MAX;
const FUEL_DRAIN_PER_SECOND = 4;
const FUEL_DRAIN_PER_TIER = 0.28;
const FUEL_PICKUP_VALUE = 22;
const FUEL_PICKUP_SPAWN_DELAY = 2800;
const FUEL_PICKUP_CHANCE = 0.52;
const FUEL_LOW_WARNING_RATIO = 0.25;
const FUEL_PICKUP_OBSTACLE_CLEAR_Y = 190;
const FUEL_PICKUP_FUEL_CLEAR_Y = 150;
const SPECIAL_FUEL_DISTANCE = 300;
const FUEL_BAR_X = 18;
const FUEL_BAR_Y = GAME_HEIGHT - 24;
const FUEL_BAR_WIDTH = 112;
const FUEL_BAR_HEIGHT = 12;
const BEST_DISTANCE_KEY = 'phaser_racing_best_distance';
const OBSTACLE_TYPES = [
    { key: 'obsCar', bodyWidth: 34, bodyHeight: 62, spawnOffset: 72 },
    { key: 'truckObstacle', bodyWidth: 44, bodyHeight: 80, spawnOffset: 92 },
    { key: 'containerObstacle', bodyWidth: 50, bodyHeight: 96, spawnOffset: 110 },
    { key: 'busObstacle', bodyWidth: 44, bodyHeight: 90, spawnOffset: 102 },
    { key: 'motorbikeObstacle', bodyWidth: 18, bodyHeight: 48, spawnOffset: 62 }
];

class RacingScene extends Phaser.Scene {
    constructor() {
        super('RacingScene');
    }

    preload() {
        // Game tự vẽ texture bằng Phaser Graphics nên không cần tải ảnh ngoài.
    }

    create() {
        this.currentLane = 1;
        this.distanceTravelled = 0;
        this.difficultyTier = 0;
        this.nextAnnouncementDistance = FIRST_ANNOUNCEMENT_DISTANCE;
        this.nextAnnouncementStep = 1000;
        this.nextSpecialFuelDistance = SPECIAL_FUEL_DISTANCE;
        this.gameSpeed = BASE_GAME_SPEED;
        this.laneMoveEase = BASE_LANE_MOVE_EASE;
        this.bestDistance = this.loadBestDistance();
        this.madeNewRecord = false;
        this.gameState = 'lobby';
        this.lobbyElements = [];
        this.gameOverElements = [];
        this.environmentObjects = [];
        this.nextIntersectionId = 0;
        this.fuel = FUEL_START;

        this.createTextures();
        this.road = this.add.tileSprite(
            GAME_WIDTH / 2,
            GAME_HEIGHT / 2,
            GAME_WIDTH,
            GAME_HEIGHT,
            'roadTexture'
        );

        this.player = this.physics.add.sprite(LANE_POSITIONS[this.currentLane], 500, 'playerCar');
        this.player.setDepth(10);
        this.player.setCollideWorldBounds(true);
        this.player.body.setSize(34, 62);
        this.player.disableBody(true, true);

        this.obstacles = this.physics.add.group();
        this.fuelPickups = this.physics.add.group();
        this.createFuelUi();

        this.messageText = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2, '', {
            fontFamily: 'Arial',
            fontSize: '64px',
            fontStyle: 'bold',
            color: '#ffcc00',
            align: 'center'
        }).setOrigin(0.5);

        this.announcementText = this.add.text(GAME_WIDTH / 2, 118, '', {
            fontFamily: 'Arial',
            fontSize: '24px',
            fontStyle: 'bold',
            color: '#ffcc00',
            align: 'center'
        }).setOrigin(0.5).setVisible(false);

        this.cursors = this.input.keyboard.createCursorKeys();
        this.keyA = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
        this.keyD = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
        this.keyW = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W);
        this.keyS = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S);
        this.keyR = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R);

        this.spawnTimer = this.time.addEvent({
            delay: BASE_SPAWN_DELAY,
            callback: this.spawnObstacle,
            callbackScope: this,
            loop: true,
            paused: true
        });

        this.intersectionTimer = this.time.addEvent({
            delay: INTERSECTION_SPAWN_DELAY,
            callback: this.spawnIntersection,
            callbackScope: this,
            loop: true,
            paused: true
        });

        this.pedestrianTimer = this.time.addEvent({
            delay: PEDESTRIAN_SPAWN_DELAY,
            callback: this.spawnRandomPedestrian,
            callbackScope: this,
            loop: true,
            paused: true
        });

        this.fuelPickupTimer = this.time.addEvent({
            delay: FUEL_PICKUP_SPAWN_DELAY,
            callback: this.spawnFuelPickup,
            callbackScope: this,
            loop: true,
            paused: true
        });

        this.physics.add.overlap(this.player, this.obstacles, this.hitObstacle, null, this);
        this.physics.add.overlap(this.player, this.fuelPickups, this.collectFuel, null, this);

        this.showLobby();
    }

    update(time, delta) {
        if (this.gameState === 'gameover') {
            this.handleRestartInput();
            return;
        }

        if (this.gameState !== 'playing') return;

        this.updateEndlessDifficulty();

        const speedFactor = this.gameSpeed * (delta / 1000);
        this.distanceTravelled += speedFactor / 10;
        this.checkDistanceMilestones();
        this.checkSpecialFuelMilestone();
        this.updateFuel(delta);

        this.road.tilePositionY -= speedFactor;
        this.updateEnvironment(speedFactor, time, delta);
        this.updateObstacles(speedFactor, time);
        this.updateFuelPickups(speedFactor);
        this.handlePlayerInput(delta);

        this.player.x = Phaser.Math.Linear(
            this.player.x,
            LANE_POSITIONS[this.currentLane],
            this.laneMoveEase
        );
        this.player.x = Phaser.Math.Clamp(this.player.x, ROAD_LEFT + 22, ROAD_RIGHT - 22);
    }

    createTextures() {
        const roadG = this.make.graphics({ x: 0, y: 0, add: false });
        roadG.fillStyle(0x7f8c8d, 1);
        roadG.fillRect(0, 0, SIDEWALK_WIDTH, 32);
        roadG.fillRect(ROAD_RIGHT, 0, SIDEWALK_WIDTH, 32);
        roadG.fillStyle(0x95a5a6, 1);
        for (let x = 0; x <= SIDEWALK_WIDTH; x += 15) {
            roadG.fillRect(x, 0, 1, 32);
            roadG.fillRect(ROAD_RIGHT + x, 0, 1, 32);
        }
        for (let y = 0; y <= 32; y += 16) {
            roadG.fillRect(0, y, SIDEWALK_WIDTH, 1);
            roadG.fillRect(ROAD_RIGHT, y, SIDEWALK_WIDTH, 1);
        }
        roadG.fillStyle(0x5f6a6a, 1);
        roadG.fillRect(SIDEWALK_WIDTH - 8, 0, 8, 32);
        roadG.fillRect(ROAD_RIGHT, 0, 8, 32);

        roadG.fillStyle(0x30343b, 1);
        roadG.fillRect(ROAD_LEFT, 0, ROAD_WIDTH, 32);
        roadG.fillStyle(0xffd54f, 1);
        roadG.fillRect(ROAD_LEFT - 4, 0, 4, 32);
        roadG.fillRect(ROAD_RIGHT, 0, 4, 32);
        for (let lane = 1; lane < LANE_COUNT; lane++) {
            const laneX = ROAD_LEFT + (LANE_WIDTH * lane);

            if (lane === 2) {
                roadG.fillStyle(0xffd54f, 1);
                roadG.fillRect(laneX - 5, 0, 3, 32);
                roadG.fillRect(laneX + 2, 0, 3, 32);
            } else {
                roadG.fillStyle(0xf5f5f5, 1);
                roadG.fillRect(laneX - 2, 0, 4, 16);
            }
        }

        roadG.generateTexture('roadTexture', GAME_WIDTH, 32);
        roadG.destroy();

        const playerG = this.make.graphics({ x: 0, y: 0, add: false });
        this.drawCar(playerG, 0xe53935, 0xffcdd2);
        playerG.generateTexture('playerCar', 42, 72);
        playerG.destroy();

        const obsG = this.make.graphics({ x: 0, y: 0, add: false });
        this.drawCar(obsG, 0x1e88e5, 0xbbdefb);
        obsG.generateTexture('obsCar', 42, 72);
        obsG.destroy();

        const truckG = this.make.graphics({ x: 0, y: 0, add: false });
        this.drawTruck(truckG);
        truckG.generateTexture('truckObstacle', 54, 90);
        truckG.destroy();

        const containerG = this.make.graphics({ x: 0, y: 0, add: false });
        this.drawContainerTruck(containerG);
        containerG.generateTexture('containerObstacle', 58, 108);
        containerG.destroy();

        const busG = this.make.graphics({ x: 0, y: 0, add: false });
        this.drawBus(busG);
        busG.generateTexture('busObstacle', 52, 100);
        busG.destroy();

        const motorbikeG = this.make.graphics({ x: 0, y: 0, add: false });
        this.drawMotorbike(motorbikeG);
        motorbikeG.generateTexture('motorbikeObstacle', 28, 58);
        motorbikeG.destroy();

        const intersectionG = this.make.graphics({ x: 0, y: 0, add: false });
        this.drawIntersection(intersectionG);
        intersectionG.generateTexture('intersectionTexture', GAME_WIDTH, 150);
        intersectionG.destroy();

        const treeG = this.make.graphics({ x: 0, y: 0, add: false });
        this.drawTree(treeG);
        treeG.generateTexture('treeDecor', 34, 46);
        treeG.destroy();

        const bigTreeG = this.make.graphics({ x: 0, y: 0, add: false });
        this.drawBigTree(bigTreeG);
        bigTreeG.generateTexture('bigTreeDecor', 84, 84);
        bigTreeG.destroy();

        const pedestrianG = this.make.graphics({ x: 0, y: 0, add: false });
        this.drawPedestrian(pedestrianG);
        pedestrianG.generateTexture('pedestrianDecor', 18, 18);
        pedestrianG.destroy();

        const fuelG = this.make.graphics({ x: 0, y: 0, add: false });
        this.drawFuelDrop(fuelG);
        fuelG.generateTexture('fuelDrop', 26, 34);
        fuelG.destroy();

        const specialFuelG = this.make.graphics({ x: 0, y: 0, add: false });
        this.drawSpecialFuelDrop(specialFuelG);
        specialFuelG.generateTexture('specialFuelDrop', 34, 42);
        specialFuelG.destroy();

    }

    createFuelUi() {
        this.fuelUi = [];

        this.fuelIcon = this.add.image(FUEL_BAR_X + 6, FUEL_BAR_Y, 'fuelDrop')
            .setOrigin(0.5)
            .setScale(0.58)
            .setDepth(30)
            .setVisible(false);
        this.fuelLabel = this.add.text(FUEL_BAR_X + 18, FUEL_BAR_Y - 16, 'XANG', {
            fontFamily: 'Arial',
            fontSize: '11px',
            fontStyle: 'bold',
            color: '#ffffff'
        }).setOrigin(0, 0.5).setDepth(30).setVisible(false);
        this.fuelBack = this.add.rectangle(
            FUEL_BAR_X + 18,
            FUEL_BAR_Y,
            FUEL_BAR_WIDTH,
            FUEL_BAR_HEIGHT,
            0x111827,
            0.9
        ).setOrigin(0, 0.5).setStrokeStyle(2, 0xffffff).setDepth(30).setVisible(false);
        this.fuelFill = this.add.rectangle(
            FUEL_BAR_X + 20,
            FUEL_BAR_Y,
            FUEL_BAR_WIDTH - 4,
            FUEL_BAR_HEIGHT - 4,
            0x22c55e,
            1
        ).setOrigin(0, 0.5).setDepth(31).setVisible(false);
        this.fuelWarningText = this.add.text(
            FUEL_BAR_X + FUEL_BAR_WIDTH + 36,
            FUEL_BAR_Y,
            'SAP HET',
            {
                fontFamily: 'Arial',
                fontSize: '11px',
                fontStyle: 'bold',
                color: '#ff3b30'
            }
        ).setOrigin(0, 0.5).setDepth(32).setVisible(false);

        this.fuelUi.push(this.fuelIcon, this.fuelLabel, this.fuelBack, this.fuelFill);
    }

    setFuelUiVisible(visible) {
        this.fuelUi.forEach((item) => item.setVisible(visible));
        this.fuelWarningText.setVisible(visible && this.fuel <= FUEL_MAX * FUEL_LOW_WARNING_RATIO);
    }

    drawFuelDrop(graphics) {
        graphics.fillStyle(0x0f5132, 1);
        graphics.fillCircle(13, 20, 11);
        graphics.fillTriangle(13, 1, 3, 18, 23, 18);

        graphics.fillStyle(0x22c55e, 1);
        graphics.fillCircle(13, 20, 8);
        graphics.fillTriangle(13, 5, 6, 18, 20, 18);

        graphics.fillStyle(0xa7f3d0, 0.85);
        graphics.fillCircle(10, 16, 3);
    }

    drawSpecialFuelDrop(graphics) {
        graphics.fillStyle(0xfacc15, 1);
        graphics.fillCircle(17, 24, 15);
        graphics.fillTriangle(17, 2, 3, 21, 31, 21);

        graphics.fillStyle(0x16a34a, 1);
        graphics.fillCircle(17, 24, 10);
        graphics.fillTriangle(17, 8, 8, 21, 26, 21);

        graphics.fillStyle(0xffffff, 0.9);
        graphics.fillCircle(13, 19, 4);

        graphics.fillStyle(0xfef08a, 1);
        graphics.fillRect(15, 30, 4, 8);
        graphics.fillRect(13, 32, 8, 4);
    }

    drawIntersection(graphics) {
        graphics.fillStyle(0x3a3f46, 1);
        graphics.fillRect(ROAD_LEFT, 48, ROAD_WIDTH, 54);

        graphics.fillStyle(0xffffff, 1);
        graphics.fillRect(ROAD_LEFT, 42, ROAD_WIDTH, 5);
        graphics.fillRect(ROAD_LEFT, 103, ROAD_WIDTH, 5);

        for (let x = ROAD_LEFT + 18; x < ROAD_RIGHT - 12; x += 28) {
            graphics.fillRect(x, 56, 16, 36);
        }

        graphics.fillStyle(0xffd54f, 1);
        const centerX = ROAD_LEFT + (ROAD_WIDTH / 2);
        graphics.fillRect(centerX - 5, 0, 3, 42);
        graphics.fillRect(centerX + 2, 0, 3, 42);
        graphics.fillRect(centerX - 5, 108, 3, 42);
        graphics.fillRect(centerX + 2, 108, 3, 42);

        this.drawTrafficLight(graphics, SIDEWALK_WIDTH / 2, 28);
        this.drawTrafficLight(graphics, ROAD_RIGHT + (SIDEWALK_WIDTH / 2), 122);
    }

    drawTrafficLight(graphics, x, y) {
        graphics.fillStyle(0x222222, 1);
        graphics.fillRect(x - 3, y, 6, 40);
        graphics.fillRect(x - 10, y - 20, 20, 34);
        graphics.fillStyle(0xff1744, 1);
        graphics.fillCircle(x, y - 13, 4);
        graphics.fillStyle(0xffeb3b, 1);
        graphics.fillCircle(x, y - 3, 4);
        graphics.fillStyle(0x00c853, 1);
        graphics.fillCircle(x, y + 7, 4);
    }

    drawTree(graphics) {
        graphics.fillStyle(0x5d4037, 1);
        graphics.fillCircle(17, 23, 6);
        graphics.fillStyle(0x795548, 1);
        graphics.fillCircle(17, 23, 4);
        graphics.fillStyle(0x1b5e20, 1);
        graphics.fillCircle(17, 18, 15);
        graphics.fillStyle(0x2e7d32, 1);
        graphics.fillCircle(10, 22, 10);
        graphics.fillCircle(24, 22, 10);
        graphics.fillCircle(17, 11, 9);
    }

    drawBigTree(graphics) {
        graphics.fillStyle(0x18a43f, 1);
        graphics.fillCircle(42, 42, 34);

        graphics.fillStyle(0x24b84a, 1);
        graphics.fillCircle(42, 26, 19);
        graphics.fillCircle(25, 41, 20);
        graphics.fillCircle(59, 41, 20);
        graphics.fillCircle(29, 33, 17);
        graphics.fillCircle(55, 33, 17);
        graphics.fillCircle(31, 54, 18);
        graphics.fillCircle(54, 54, 18);
        graphics.fillCircle(42, 42, 21);

        graphics.fillStyle(0x45d463, 0.75);
        graphics.fillCircle(36, 35, 8);
        graphics.fillCircle(50, 44, 9);
    }

    drawPedestrian(graphics) {
        graphics.fillStyle(0x263238, 1);
        graphics.fillCircle(9, 13, 3);

        graphics.fillStyle(0x1565c0, 1);
        graphics.fillCircle(9, 10, 5);

        graphics.fillStyle(0x90caf9, 1);
        graphics.fillCircle(7, 9, 2);
        graphics.fillCircle(11, 9, 2);

        graphics.fillStyle(0xffccbc, 1);
        graphics.fillCircle(9, 4, 4);
        graphics.fillCircle(5, 11, 2);
        graphics.fillCircle(13, 11, 2);
    }

    drawCar(graphics, bodyColor, windowColor) {
        graphics.fillStyle(bodyColor, 1);
        graphics.fillRect(2, 0, 38, 72);

        graphics.fillStyle(windowColor, 1);
        graphics.fillRect(9, 9, 24, 16);
        graphics.fillRect(9, 42, 24, 16);

        graphics.fillStyle(0x111111, 1);
        graphics.fillRect(0, 10, 4, 14);
        graphics.fillRect(38, 10, 4, 14);
        graphics.fillRect(0, 48, 4, 14);
        graphics.fillRect(38, 48, 4, 14);

        graphics.fillStyle(0xfff59d, 1);
        graphics.fillRect(7, 2, 8, 4);
        graphics.fillRect(27, 2, 8, 4);
        graphics.fillStyle(0xff1744, 1);
        graphics.fillRect(7, 66, 8, 4);
        graphics.fillRect(27, 66, 8, 4);
    }

    drawTruck(graphics) {
        graphics.fillStyle(0x283747, 1);
        graphics.fillRect(10, 0, 34, 30);
        graphics.fillStyle(0xb3e5fc, 1);
        graphics.fillRect(15, 7, 24, 12);
        graphics.fillStyle(0x5d6d7e, 1);
        graphics.fillRect(5, 32, 44, 56);
        graphics.fillStyle(0x111111, 1);
        graphics.fillRect(1, 8, 5, 16);
        graphics.fillRect(48, 8, 5, 16);
        graphics.fillRect(1, 60, 5, 18);
        graphics.fillRect(48, 60, 5, 18);
        graphics.fillStyle(0xfff59d, 1);
        graphics.fillRect(12, 1, 8, 4);
        graphics.fillRect(34, 1, 8, 4);
        graphics.fillStyle(0xff1744, 1);
        graphics.fillRect(12, 83, 8, 4);
        graphics.fillRect(34, 83, 8, 4);
    }

    drawContainerTruck(graphics) {
        graphics.fillStyle(0x263238, 1);
        graphics.fillRect(11, 0, 36, 28);
        graphics.fillStyle(0xc8e6ff, 1);
        graphics.fillRect(17, 6, 24, 10);
        graphics.fillStyle(0xb74f1f, 1);
        graphics.fillRect(4, 32, 50, 72);
        graphics.fillStyle(0x8f3b17, 1);
        for (let y = 40; y < 98; y += 14) {
            graphics.fillRect(9, y, 40, 3);
        }
        graphics.fillStyle(0x111111, 1);
        graphics.fillRect(0, 8, 5, 18);
        graphics.fillRect(53, 8, 5, 18);
        graphics.fillRect(0, 78, 5, 18);
        graphics.fillRect(53, 78, 5, 18);
        graphics.fillStyle(0xfff59d, 1);
        graphics.fillRect(13, 1, 8, 4);
        graphics.fillRect(37, 1, 8, 4);
        graphics.fillStyle(0xff1744, 1);
        graphics.fillRect(10, 101, 8, 4);
        graphics.fillRect(40, 101, 8, 4);
    }

    drawBus(graphics) {
        graphics.fillStyle(0xf4b942, 1);
        graphics.fillRect(4, 0, 44, 98);
        graphics.fillStyle(0x3f51b5, 1);
        graphics.fillRect(10, 6, 32, 14);
        graphics.fillRect(10, 28, 32, 12);
        graphics.fillRect(10, 48, 32, 12);
        graphics.fillStyle(0x263238, 1);
        graphics.fillRect(12, 76, 28, 14);
        graphics.fillStyle(0x111111, 1);
        graphics.fillRect(0, 16, 5, 18);
        graphics.fillRect(47, 16, 5, 18);
        graphics.fillRect(0, 66, 5, 18);
        graphics.fillRect(47, 66, 5, 18);
        graphics.fillStyle(0xfff59d, 1);
        graphics.fillRect(8, 1, 8, 4);
        graphics.fillRect(36, 1, 8, 4);
        graphics.fillStyle(0xff1744, 1);
        graphics.fillRect(8, 92, 8, 4);
        graphics.fillRect(36, 92, 8, 4);
    }

    drawMotorbike(graphics) {
        graphics.fillStyle(0x111111, 1);
        graphics.fillRect(10, 0, 8, 12);
        graphics.fillRect(10, 46, 8, 12);
        graphics.fillStyle(0x8e24aa, 1);
        graphics.fillRect(8, 12, 12, 34);
        graphics.fillStyle(0xffccbc, 1);
        graphics.fillRect(6, 20, 16, 12);
        graphics.fillStyle(0xe0e0e0, 1);
        graphics.fillRect(4, 9, 20, 4);
        graphics.fillRect(4, 45, 20, 4);
        graphics.fillStyle(0xfff59d, 1);
        graphics.fillRect(12, 1, 4, 4);
        graphics.fillStyle(0xff1744, 1);
        graphics.fillRect(12, 53, 4, 4);
    }

    updateEndlessDifficulty() {
        this.gameSpeed = Math.min(
            MAX_GAME_SPEED,
            BASE_GAME_SPEED +
                (this.distanceTravelled * SPEED_GAIN_PER_METER) +
                (this.difficultyTier * SPEED_GAIN_PER_TIER)
        );

        this.laneMoveEase = Math.min(
            MAX_LANE_MOVE_EASE,
            BASE_LANE_MOVE_EASE + (this.distanceTravelled * LANE_EASE_GAIN_PER_METER)
        );

        this.spawnTimer.delay = Math.max(
            MIN_SPAWN_DELAY,
            BASE_SPAWN_DELAY -
                (this.distanceTravelled * SPAWN_DELAY_GAIN_PER_METER) -
                (this.difficultyTier * SPAWN_DELAY_GAIN_PER_TIER)
        );
    }

    checkDistanceMilestones() {
        const reachedTier = Math.floor(this.distanceTravelled / DIFFICULTY_STEP_DISTANCE);

        if (reachedTier > this.difficultyTier) {
            this.difficultyTier = reachedTier;
        }

        while (this.distanceTravelled >= this.nextAnnouncementDistance) {
            this.showDistanceAnnouncement(this.nextAnnouncementDistance);
            this.nextAnnouncementDistance += this.nextAnnouncementStep;
            this.nextAnnouncementStep += 500;
        }
    }

    showDistanceAnnouncement(distance) {
        this.announcementText
            .setText(`${distance}m!`)
            .setVisible(true)
            .setAlpha(1);

        this.tweens.killTweensOf(this.announcementText);
        this.tweens.add({
            targets: this.announcementText,
            alpha: 0,
            duration: ANNOUNCEMENT_DURATION,
            ease: 'Cubic.easeOut',
            onComplete: () => {
                this.announcementText.setVisible(false);
            }
        });
    }

    updateEnvironment(speedFactor, time, delta) {
        this.environmentObjects.forEach((item) => {
            const isPedestrianHandlingIntersection = item.isCrossingIntersection || item.isWaitingAtIntersection;
            const pedestrianStep = item.decorType === 'pedestrian' && !isPedestrianHandlingIntersection
                ? item.walkVelocity * (delta / 1000)
                : 0;

            item.y += (speedFactor * item.scrollMultiplier) + pedestrianStep;

            if (item.y > GAME_HEIGHT + 140) {
                item.destroy();
            }
        });

        const intersections = this.environmentObjects.filter((item) => (
            item.active && item.objectType === 'intersection'
        ));

        this.environmentObjects.forEach((item) => {
            if (item.active && item.decorType === 'pedestrian') {
                this.updatePedestrianIntersection(item, intersections, time, delta);
            }
        });

        this.clearDecorationsNearIntersections();
        this.environmentObjects = this.environmentObjects.filter((item) => item.active);
        this.maintainTreeRows();
    }

    spawnIntersection() {
        if (this.gameState !== 'playing') return;

        this.clearSidewalkDecorationsNearY(INTERSECTION_START_Y);

        const intersection = this.add.image(GAME_WIDTH / 2, INTERSECTION_START_Y, 'intersectionTexture')
            .setOrigin(0.5)
            .setDepth(1);

        intersection.scrollMultiplier = 1;
        intersection.objectType = 'intersection';
        intersection.intersectionId = this.nextIntersectionId++;
        this.environmentObjects.push(intersection);
    }

    spawnSidewalkDecoration(y = -45) {
        if (this.gameState !== 'playing' && y < 0) return;

        this.spawnTreeRow(y);
    }

    getSidewalkDecorX(side, decorKey) {
        if (decorKey === 'bigTreeDecor') {
            return side === 'left'
                ? Phaser.Math.Between(SIDEWALK_WIDTH - 34, SIDEWALK_WIDTH - 26)
                : Phaser.Math.Between(ROAD_RIGHT + 26, ROAD_RIGHT + 34);
        }

        return side === 'left'
            ? Phaser.Math.Between(SIDEWALK_WIDTH - 24, SIDEWALK_WIDTH - 12)
            : Phaser.Math.Between(ROAD_RIGHT + 12, ROAD_RIGHT + 24);
    }

    seedSidewalkDecorations() {
        for (let y = -TREE_ROW_SPACING; y <= GAME_HEIGHT + TREE_ROW_SPACING; y += TREE_ROW_SPACING) {
            this.spawnTreeRow(y);
        }
    }

    spawnTreeRow(y) {
        if (this.isNearIntersection(y)) return;
        if (this.hasTreeRowNear(y)) return;

        ['left', 'right'].forEach((side) => {
            const x = side === 'left'
                ? SIDEWALK_WIDTH - TREE_ROW_X_OFFSET
                : ROAD_RIGHT + TREE_ROW_X_OFFSET;
            const tree = this.add.image(x, y, 'bigTreeDecor')
                .setOrigin(0.5)
                .setDepth(2);

            tree.scrollMultiplier = 1;
            tree.objectType = 'sidewalkDecor';
            tree.decorType = 'treeRow';
            this.environmentObjects.push(tree);
        });
    }

    seedPedestrians() {
        const visibleGapCount = Math.ceil(GAME_HEIGHT / TREE_ROW_SPACING);

        for (let i = 0; i < 8; i++) {
            const gapIndex = Phaser.Math.Between(0, visibleGapCount);
            const y = (TREE_ROW_SPACING / 2) + (gapIndex * TREE_ROW_SPACING);

            this.spawnRandomPedestrian(y);
        }
    }

    spawnRandomPedestrian(y = null) {
        if (this.gameState !== 'playing' && y === null) return;

        const activePedestrians = this.environmentObjects.filter((item) => (
            item.active && item.decorType === 'pedestrian'
        ));

        if (activePedestrians.length >= PEDESTRIAN_MAX_COUNT) return;

        for (let attempt = 0; attempt < 10; attempt++) {
            const spawnY = y === null
                ? this.getTopPedestrianSpawnY()
                : y + Phaser.Math.Between(-28, 28);
            const side = Phaser.Math.Between(0, 1) === 0 ? 'left' : 'right';

            if (this.spawnPedestrian(spawnY, side)) return;
        }
    }

    getTopPedestrianSpawnY() {
        const treeRows = this.environmentObjects.filter((item) => (
            item.active && item.decorType === 'treeRow'
        ));

        if (treeRows.length === 0) {
            return -TREE_ROW_SPACING / 2;
        }

        const topTreeY = Math.min(...treeRows.map((item) => item.y));

        return topTreeY - (TREE_ROW_SPACING / 2) + Phaser.Math.Between(-24, 24);
    }

    spawnPedestrian(y, side) {
        if (this.isNearIntersection(y)) return;
        if (this.hasPedestrianNear(y, side)) return;

        const x = side === 'left'
            ? PEDESTRIAN_EDGE_OFFSET
            : GAME_WIDTH - PEDESTRIAN_EDGE_OFFSET;
        const walkDirection = Phaser.Math.Between(0, 1) === 0 ? -1 : 1;
        const walkSpeed = Phaser.Math.Between(
            PEDESTRIAN_WALK_MIN_SPEED,
            PEDESTRIAN_WALK_MAX_SPEED
        );
        const pedestrian = this.add.image(x, y, 'pedestrianDecor')
            .setOrigin(0.5)
            .setDepth(1.5);

        pedestrian.baseX = x;
        pedestrian.baseAngle = walkDirection > 0 ? 180 : 0;
        pedestrian.walkPhase = Phaser.Math.FloatBetween(0, Math.PI * 2);
        pedestrian.walkAnimSpeed = Phaser.Math.FloatBetween(
            PEDESTRIAN_WALK_SPEED * 0.75,
            PEDESTRIAN_WALK_SPEED * 1.35
        );
        pedestrian.walkVelocity = walkDirection * walkSpeed;
        pedestrian.scrollMultiplier = PEDESTRIAN_SCROLL_MULTIPLIER + Phaser.Math.FloatBetween(-0.03, 0.03);
        pedestrian.objectType = 'sidewalkDecor';
        pedestrian.decorType = 'pedestrian';
        pedestrian.side = side;
        pedestrian.handledIntersectionId = null;
        pedestrian.isCrossingIntersection = false;
        pedestrian.isWaitingAtIntersection = false;
        pedestrian.setAngle(pedestrian.baseAngle);
        pedestrian.setFlipX(side === 'right');
        this.environmentObjects.push(pedestrian);

        return true;
    }

    updatePedestrianIntersection(pedestrian, intersections, time, delta) {
        if (pedestrian.isCrossingIntersection) {
            this.updatePedestrianCrossing(pedestrian, intersections, delta);
            return;
        }

        if (pedestrian.isWaitingAtIntersection) {
            this.updatePedestrianWaiting(pedestrian, intersections, time);
            return;
        }

        const intersection = this.getNearbyIntersection(pedestrian, intersections);

        if (
            intersection
            && pedestrian.handledIntersectionId !== intersection.intersectionId
        ) {
            if (Phaser.Math.FloatBetween(0, 1) < PEDESTRIAN_CROSS_CHANCE) {
                this.startPedestrianCrossing(pedestrian, intersection);
            } else {
                this.startPedestrianWaiting(pedestrian, intersection);
            }

            return;
        }

        this.animateWalkingPedestrian(pedestrian, time);
    }

    getNearbyIntersection(pedestrian, intersections) {
        return intersections.find((intersection) => (
            Math.abs(pedestrian.y - intersection.y) < PEDESTRIAN_INTERSECTION_TRIGGER
        ));
    }

    startPedestrianCrossing(pedestrian, intersection) {
        const targetSide = pedestrian.side === 'left' ? 'right' : 'left';

        pedestrian.isCrossingIntersection = true;
        pedestrian.crossingIntersectionId = intersection.intersectionId;
        pedestrian.crossTargetX = targetSide === 'left'
            ? PEDESTRIAN_EDGE_OFFSET
            : GAME_WIDTH - PEDESTRIAN_EDGE_OFFSET;
        pedestrian.crossTargetSide = targetSide;
        pedestrian.baseAngle = targetSide === 'left' ? -90 : 90;
    }

    updatePedestrianCrossing(pedestrian, intersections, delta) {
        const intersection = intersections.find((item) => (
            item.intersectionId === pedestrian.crossingIntersectionId
        ));

        if (!intersection) {
            this.finishPedestrianIntersection(pedestrian);
            return;
        }

        const direction = Math.sign(pedestrian.crossTargetX - pedestrian.x);
        const step = direction * PEDESTRIAN_CROSS_SPEED * (delta / 1000);

        pedestrian.y = Phaser.Math.Linear(pedestrian.y, intersection.y, 0.35);
        pedestrian.x = Math.abs(step) >= Math.abs(pedestrian.crossTargetX - pedestrian.x)
            ? pedestrian.crossTargetX
            : pedestrian.x + step;
        pedestrian.baseX = pedestrian.x;
        pedestrian.angle = pedestrian.baseAngle;

        if (pedestrian.x === pedestrian.crossTargetX) {
            pedestrian.side = pedestrian.crossTargetSide;
            pedestrian.baseX = pedestrian.crossTargetX;
            this.finishPedestrianIntersection(pedestrian);
        }
    }

    startPedestrianWaiting(pedestrian, intersection) {
        pedestrian.isWaitingAtIntersection = true;
        pedestrian.waitingIntersectionId = intersection.intersectionId;
        pedestrian.waitOffset = Phaser.Math.Between(-38, 38);
        pedestrian.waitUntil = this.time.now + Phaser.Math.Between(900, 1800);
        pedestrian.handledIntersectionId = intersection.intersectionId;
        pedestrian.angle = pedestrian.baseAngle;
    }

    updatePedestrianWaiting(pedestrian, intersections, time) {
        const intersection = intersections.find((item) => (
            item.intersectionId === pedestrian.waitingIntersectionId
        ));

        if (!intersection || time >= pedestrian.waitUntil) {
            pedestrian.isWaitingAtIntersection = false;
            pedestrian.waitingIntersectionId = null;
            pedestrian.waitUntil = null;
            this.animateWalkingPedestrian(pedestrian, time);
            return;
        }

        pedestrian.y = intersection.y + pedestrian.waitOffset;
        pedestrian.x = pedestrian.baseX;
        pedestrian.angle = pedestrian.baseAngle;
    }

    finishPedestrianIntersection(pedestrian) {
        pedestrian.handledIntersectionId = pedestrian.crossingIntersectionId;
        pedestrian.isCrossingIntersection = false;
        pedestrian.crossingIntersectionId = null;
        pedestrian.crossTargetX = null;
        pedestrian.crossTargetSide = null;
        pedestrian.baseAngle = pedestrian.walkVelocity > 0 ? 180 : 0;
        pedestrian.setFlipX(pedestrian.side === 'right');
    }

    animateWalkingPedestrian(pedestrian, time) {
        const walkCycle = Math.sin((time * pedestrian.walkAnimSpeed) + pedestrian.walkPhase);

        pedestrian.x = pedestrian.baseX + (walkCycle * PEDESTRIAN_WALK_SWAY);
        pedestrian.angle = pedestrian.baseAngle + (walkCycle * PEDESTRIAN_WALK_ANGLE);
    }

    maintainTreeRows() {
        let treeRows = this.environmentObjects.filter((item) => (
            item.active && item.decorType === 'treeRow'
        ));

        if (treeRows.length < TREE_ROW_REFILL_MIN_COUNT) {
            this.seedSidewalkDecorations();
            treeRows = this.environmentObjects.filter((item) => (
                item.active && item.decorType === 'treeRow'
            ));
        }

        if (treeRows.length === 0) {
            this.spawnTreeRow(-TREE_ROW_SPACING);
            return;
        }

        const topTreeY = Math.min(...treeRows.map((item) => item.y));

        if (topTreeY > 0) {
            this.spawnTreeRow(topTreeY - TREE_ROW_SPACING);
        }
    }

    hasTreeRowNear(y) {
        return this.environmentObjects.some((item) => (
            item.active
            && item.decorType === 'treeRow'
            && Math.abs(item.y - y) < TREE_ROW_SPACING * 0.8
        ));
    }

    hasPedestrianNear(y, side = null) {
        return this.environmentObjects.some((item) => (
            item.active
            && item.decorType === 'pedestrian'
            && (side === null || item.side === side)
            && Math.abs(item.y - y) < PEDESTRIAN_CLEAR_DISTANCE
        ));
    }

    isNearIntersection(y) {
        return this.environmentObjects.some((item) => (
            item.active
            && item.objectType === 'intersection'
            && Math.abs(item.y - y) < INTERSECTION_CLEAR_DISTANCE
        ));
    }

    clearDecorationsNearIntersections() {
        const intersections = this.environmentObjects.filter((item) => (
            item.active && item.objectType === 'intersection'
        ));

        if (intersections.length === 0) return;

        this.environmentObjects.forEach((item) => {
            if (
                !item.active
                || item.objectType !== 'sidewalkDecor'
                || item.decorType === 'pedestrian'
            ) return;

            const touchesIntersection = intersections.some((intersection) => (
                Math.abs(item.y - intersection.y) < INTERSECTION_CLEAR_DISTANCE
            ));

            if (touchesIntersection) {
                item.destroy();
            }
        });
    }

    clearSidewalkDecorationsNearY(y) {
        this.environmentObjects.forEach((item) => {
            if (
                item.active
                && item.objectType === 'sidewalkDecor'
                && item.decorType !== 'pedestrian'
                && Math.abs(item.y - y) < INTERSECTION_CLEAR_DISTANCE
            ) {
                item.destroy();
            }
        });
    }

    setEnvironmentTimersPaused(paused) {
        this.intersectionTimer.paused = paused;
        this.pedestrianTimer.paused = paused;
        this.fuelPickupTimer.paused = paused;
    }

    clearEnvironment() {
        this.environmentObjects.forEach((item) => {
            item.destroy();
        });
        this.environmentObjects = [];
    }

    updateObstacles(speedFactor, time) {
        this.obstacles.getChildren().forEach((obs) => {
            if (obs.trafficDirection === 'opposite' && time >= obs.nextSpeedChangeAt) {
                this.changeObstacleSpeed(obs, time);
            }

            obs.y += speedFactor * obs.speedMultiplier * obs.directionSpeed;

            if (obs.y > GAME_HEIGHT + 120 || obs.y < -120) {
                obs.destroy();
            }
        });
    }

    updateFuel(delta) {
        const drain = (FUEL_DRAIN_PER_SECOND + (this.difficultyTier * FUEL_DRAIN_PER_TIER)) * (delta / 1000);

        this.fuel = Phaser.Math.Clamp(this.fuel - drain, 0, FUEL_MAX);
        this.updateFuelUi();

        if (this.fuel <= 0) {
            this.endRun();
        }
    }

    updateFuelUi() {
        const fuelRatio = Phaser.Math.Clamp(this.fuel / FUEL_MAX, 0, 1);
        const lowFuel = fuelRatio <= FUEL_LOW_WARNING_RATIO;

        this.fuelFill.displayWidth = (FUEL_BAR_WIDTH - 4) * fuelRatio;
        this.fuelWarningText.setVisible(this.fuelIcon.visible && lowFuel);
        this.fuelWarningText.setAlpha(lowFuel ? 0.45 + (Math.sin(this.time.now * 0.012) * 0.35) + 0.2 : 0);

        if (fuelRatio <= 0.22) {
            this.fuelFill.setFillStyle(0xef4444, 1);
            return;
        }

        if (fuelRatio <= 0.45) {
            this.fuelFill.setFillStyle(0xf59e0b, 1);
            return;
        }

        this.fuelFill.setFillStyle(0x22c55e, 1);
    }

    updateFuelPickups(speedFactor) {
        this.fuelPickups.getChildren().forEach((fuel) => {
            fuel.y += speedFactor * fuel.scrollMultiplier;
            fuel.angle += fuel.spinSpeed;

            if (fuel.y > GAME_HEIGHT + 60) {
                fuel.destroy();
            }
        });
    }

    spawnFuelPickup() {
        if (this.gameState !== 'playing') return;
        if (this.fuel >= FUEL_MAX * 0.92) return;
        if (Phaser.Math.FloatBetween(0, 1) > FUEL_PICKUP_CHANCE) return;
        if (this.fuelPickups.countActive(true) >= 2) return;

        const spawnY = -45;
        const lanes = Phaser.Utils.Array.Shuffle([0, 1, 2, 3]);
        const laneIndex = lanes.find((lane) => this.canSpawnFuelInLane(lane, spawnY));

        if (laneIndex === undefined) return;

        const fuel = this.fuelPickups.create(LANE_POSITIONS[laneIndex], spawnY, 'fuelDrop');

        fuel.setOrigin(0.5);
        fuel.setDepth(7);
        fuel.body.setSize(18, 24, true);
        fuel.laneIndex = laneIndex;
        fuel.scrollMultiplier = 1;
        fuel.spinSpeed = Phaser.Math.FloatBetween(-1.5, 1.5);
    }

    checkSpecialFuelMilestone() {
        if (this.distanceTravelled < this.nextSpecialFuelDistance) return;
        if (this.hasActiveSpecialFuel()) return;

        if (this.spawnSpecialFuelPickup()) {
            this.nextSpecialFuelDistance += SPECIAL_FUEL_DISTANCE;
        }
    }

    spawnSpecialFuelPickup() {
        const spawnY = -55;
        const lanes = Phaser.Utils.Array.Shuffle([0, 1, 2, 3]);
        const laneIndex = lanes.find((lane) => this.canSpawnFuelInLane(lane, spawnY));

        if (laneIndex === undefined) return false;

        const fuel = this.fuelPickups.create(LANE_POSITIONS[laneIndex], spawnY, 'specialFuelDrop');

        fuel.setOrigin(0.5);
        fuel.setDepth(7);
        fuel.body.setSize(22, 28, true);
        fuel.laneIndex = laneIndex;
        fuel.isSpecialFuel = true;
        fuel.scrollMultiplier = 1;
        fuel.spinSpeed = Phaser.Math.FloatBetween(-2, 2);

        return true;
    }

    hasActiveSpecialFuel() {
        return this.fuelPickups.getChildren().some((fuel) => (
            fuel.active && fuel.isSpecialFuel
        ));
    }

    canSpawnFuelInLane(laneIndex, y) {
        const laneX = LANE_POSITIONS[laneIndex];
        const hasObstacleTooClose = this.obstacles.getChildren().some((obstacle) => (
            Math.abs(obstacle.x - laneX) < LANE_WIDTH * 0.35
            && Math.abs(obstacle.y - y) < FUEL_PICKUP_OBSTACLE_CLEAR_Y
        ));

        if (hasObstacleTooClose) return false;

        return !this.hasFuelNearLane(laneIndex, y, FUEL_PICKUP_FUEL_CLEAR_Y);
    }

    hasFuelNearLane(laneIndex, y, clearDistance) {
        return this.fuelPickups.getChildren().some((fuel) => (
            fuel.active
            && fuel.laneIndex === laneIndex
            && Math.abs(fuel.y - y) < clearDistance
        ));
    }

    collectFuel(player, fuel) {
        const collectedSpecial = fuel.isSpecialFuel;

        fuel.destroy();
        this.fuel = collectedSpecial
            ? FUEL_MAX
            : Phaser.Math.Clamp(this.fuel + FUEL_PICKUP_VALUE, 0, FUEL_MAX);
        this.updateFuelUi();

        this.tweens.add({
            targets: this.fuelIcon,
            scale: collectedSpecial ? 0.88 : 0.75,
            duration: 80,
            yoyo: true,
            ease: 'Sine.easeOut'
        });
    }

    clearFuelPickups() {
        this.fuelPickups.clear(true, true);
    }

    handlePlayerInput(delta) {
        const moveLeft =
            Phaser.Input.Keyboard.JustDown(this.cursors.left) ||
            Phaser.Input.Keyboard.JustDown(this.keyA);

        const moveRight =
            Phaser.Input.Keyboard.JustDown(this.cursors.right) ||
            Phaser.Input.Keyboard.JustDown(this.keyD);

        if (moveLeft && this.currentLane > 0) {
            this.currentLane--;
        }

        if (moveRight && this.currentLane < LANE_COUNT - 1) {
            this.currentLane++;
        }

        const moveUp = this.cursors.up.isDown || this.keyW.isDown;
        const moveDown = this.cursors.down.isDown || this.keyS.isDown;
        const verticalStep = PLAYER_VERTICAL_SPEED * (delta / 1000);

        if (moveUp) {
            this.player.y -= verticalStep;
        }

        if (moveDown) {
            this.player.y += verticalStep;
        }

        this.player.y = Phaser.Math.Clamp(this.player.y, PLAYER_MIN_Y, PLAYER_MAX_Y);
    }

    handleRestartInput() {
        if (Phaser.Input.Keyboard.JustDown(this.keyR)) {
            this.restartRun();
        }
    }

    loadBestDistance() {
        const savedDistance = Number(localStorage.getItem(BEST_DISTANCE_KEY));

        return Number.isFinite(savedDistance) ? savedDistance : 0;
    }

    saveBestDistance(distance) {
        localStorage.setItem(BEST_DISTANCE_KEY, String(Math.floor(distance)));
    }

    updateBestDistance() {
        const currentDistance = Math.floor(this.distanceTravelled);

        this.madeNewRecord = currentDistance > this.bestDistance;

        if (this.madeNewRecord) {
            this.bestDistance = currentDistance;
            this.saveBestDistance(this.bestDistance);
        }
    }

    showLobby() {
        this.gameState = 'lobby';
        this.physics.resume();
        this.spawnTimer.paused = true;
        this.setEnvironmentTimersPaused(true);
        this.clearEnvironment();
        this.obstacles.clear(true, true);
        this.clearFuelPickups();
        this.setFuelUiVisible(false);
        this.player.disableBody(true, true);
        this.messageText.setVisible(false);
        this.announcementText.setVisible(false);
        this.tweens.killTweensOf(this.announcementText);
        this.clearGameOverMenu();
        this.clearLobby();

        const background = this.add.rectangle(
            GAME_WIDTH / 2,
            GAME_HEIGHT / 2,
            GAME_WIDTH,
            GAME_HEIGHT,
            0x14213d,
            1
        );

        const title = this.add.text(GAME_WIDTH / 2, 110, 'ĐUA XE VÔ TẬN', {
            fontFamily: 'Arial',
            fontSize: '28px',
            fontStyle: 'bold',
            color: '#ffffff',
            align: 'center'
        }).setOrigin(0.5);

        const subtitle = this.add.text(GAME_WIDTH / 2, 158, 'Chạy càng xa càng tốt', {
            fontFamily: 'Arial',
            fontSize: '17px',
            color: '#cfd8dc',
            align: 'center'
        }).setOrigin(0.5);

        const bestText = this.add.text(GAME_WIDTH / 2, 210, `Ky luc: ${Math.floor(this.bestDistance)}m`, {
            fontFamily: 'Arial',
            fontSize: '18px',
            fontStyle: 'bold',
            color: '#ffcc00',
            align: 'center'
        }).setOrigin(0.5);

        const playButton = this.createMenuButton(
            GAME_WIDTH / 2,
            300,
            180,
            52,
            'CHƠI',
            0x22a06b,
            0xdfffe8,
            () => this.startGame()
        );

        const helpText = this.add.text(GAME_WIDTH / 2, 440, 'Di chuyển: A/D hoặc ←/→, W/S hoặc ↑/↓', {
            fontFamily: 'Arial',
            fontSize: '14px',
            color: '#b0bec5',
            align: 'center'
        }).setOrigin(0.5);

        this.lobbyElements.push(background, title, subtitle, bestText, ...playButton, helpText);
    }

    clearLobby() {
        this.lobbyElements.forEach((element) => {
            element.destroy();
        });
        this.lobbyElements = [];
    }

    createMenuButton(x, y, width, height, label, fillColor, strokeColor, callback, depth = 0) {
        const rect = this.add.rectangle(x, y, width, height, fillColor, 1)
            .setStrokeStyle(2, strokeColor)
            .setInteractive({ useHandCursor: true })
            .setDepth(depth);

        const text = this.add.text(x, y, label, {
            fontFamily: 'Arial',
            fontSize: '18px',
            fontStyle: 'bold',
            color: '#ffffff',
            align: 'center'
        }).setOrigin(0.5).setDepth(depth + 1);

        rect.on('pointerdown', callback);

        return [rect, text];
    }

    clearGameOverMenu() {
        this.gameOverElements.forEach((element) => {
            element.destroy();
        });
        this.gameOverElements = [];
    }

    showGameOverMenu() {
        this.clearGameOverMenu();

        const background = this.add.rectangle(
            GAME_WIDTH / 2,
            GAME_HEIGHT / 2,
            GAME_WIDTH,
            GAME_HEIGHT,
            0x3a0f17,
            1
        ).setDepth(MENU_DEPTH);

        const title = this.add.text(GAME_WIDTH / 2, 210, 'THUA RỒI!', {
            fontFamily: 'Arial',
            fontSize: '38px',
            fontStyle: 'bold',
            color: '#ff3333',
            align: 'center'
        }).setOrigin(0.5).setDepth(MENU_DEPTH + 1);

        const distanceText = this.add.text(
            GAME_WIDTH / 2,
            270,
            `Quãng đường: ${Math.floor(this.distanceTravelled)}m`,
            {
                fontFamily: 'Arial',
                fontSize: '22px',
                fontStyle: 'bold',
                color: '#ffffff',
                align: 'center'
            }
        ).setOrigin(0.5).setDepth(MENU_DEPTH + 1);

        const recordText = this.add.text(
            GAME_WIDTH / 2,
            304,
            this.madeNewRecord
                ? `KY LUC MOI: ${Math.floor(this.bestDistance)}m!`
                : `Ky luc: ${Math.floor(this.bestDistance)}m`,
            {
                fontFamily: 'Arial',
                fontSize: this.madeNewRecord ? '21px' : '17px',
                fontStyle: 'bold',
                color: this.madeNewRecord ? '#ffcc00' : '#cfd8dc',
                align: 'center'
            }
        ).setOrigin(0.5).setDepth(MENU_DEPTH + 1);

        const retryButton = this.createMenuButton(
            GAME_WIDTH / 2,
            350,
            220,
            46,
            'CHƠI LẠI',
            0x22a06b,
            0xdfffe8,
            () => this.restartRun(),
            MENU_DEPTH + 1
        );

        const lobbyButton = this.createMenuButton(
            GAME_WIDTH / 2,
            410,
            220,
            46,
            'VỀ SẢNH CHỜ',
            0x3d5afe,
            0xd6ddff,
            () => this.showLobby(),
            MENU_DEPTH + 1
        );

        const shortcut = this.add.text(GAME_WIDTH / 2, 470, 'Phím nhanh: R để chơi lại', {
            fontFamily: 'Arial',
            fontSize: '14px',
            color: '#cfd8dc',
            align: 'center'
        }).setOrigin(0.5).setDepth(MENU_DEPTH + 1);

        this.gameOverElements.push(background, title, distanceText, recordText, ...retryButton, ...lobbyButton, shortcut);
    }

    startGame() {
        this.clearLobby();
        this.clearGameOverMenu();
        this.restartRun();
    }

    restartRun() {
        this.gameState = 'countdown';
        this.physics.resume();
        this.clearGameOverMenu();

        this.distanceTravelled = 0;
        this.difficultyTier = 0;
        this.nextAnnouncementDistance = FIRST_ANNOUNCEMENT_DISTANCE;
        this.nextAnnouncementStep = 1000;
        this.nextSpecialFuelDistance = SPECIAL_FUEL_DISTANCE;
        this.gameSpeed = BASE_GAME_SPEED;
        this.laneMoveEase = BASE_LANE_MOVE_EASE;
        this.currentLane = 1;
        this.fuel = FUEL_START;
        this.fuelIcon.setScale(0.58);
        this.updateFuelUi();
        this.setFuelUiVisible(true);
        this.announcementText.setVisible(false);
        this.tweens.killTweensOf(this.announcementText);

        this.obstacles.clear(true, true);
        this.clearFuelPickups();
        this.clearEnvironment();
        this.seedSidewalkDecorations();
        this.seedPedestrians();
        this.player.enableBody(true, LANE_POSITIONS[this.currentLane], 500, true, true);
        this.spawnTimer.paused = true;
        this.spawnTimer.delay = BASE_SPAWN_DELAY;
        this.spawnTimer.elapsed = 0;
        this.setEnvironmentTimersPaused(true);
        this.intersectionTimer.elapsed = 0;
        this.pedestrianTimer.elapsed = 0;
        this.fuelPickupTimer.elapsed = 0;

        this.startCountdown();
    }

    startCountdown() {
        this.gameState = 'countdown';
        this.messageText.setStyle({
            fontFamily: 'Arial',
            fontSize: '64px',
            fontStyle: 'bold',
            color: '#ffcc00',
            align: 'center'
        });
        this.messageText.setVisible(true);

        let count = 3;
        this.messageText.setText(count);

        const countdownTimer = this.time.addEvent({
            delay: 1000,
            callback: () => {
                count--;

                if (count > 0) {
                    this.messageText.setText(count);
                    return;
                }

                if (count === 0) {
                    this.messageText.setText('XUẤT PHÁT!');
                    return;
                }

                this.messageText.setVisible(false);
                this.gameState = 'playing';
                this.spawnTimer.paused = false;
                this.setEnvironmentTimersPaused(false);
                countdownTimer.remove(false);
            },
            loop: true
        });
    }

    spawnObstacle() {
        if (this.gameState !== 'playing') return;

        const lanes = Phaser.Utils.Array.Shuffle([0, 1, 2, 3]);
        let obstacleCount = 1;
        const distance = this.distanceTravelled;

        if (Phaser.Math.FloatBetween(0, 1) < this.getDoubleObstacleChance(distance)) {
            obstacleCount++;
        }

        if (Phaser.Math.FloatBetween(0, 1) < this.getTripleObstacleChance(distance)) {
            obstacleCount++;
        }

        if (Phaser.Math.FloatBetween(0, 1) < this.getFourObstacleChance(distance)) {
            obstacleCount++;
        }

        obstacleCount = Math.min(obstacleCount, LANE_COUNT);

        let createdObstacles = 0;

        for (let i = 0; i < lanes.length && createdObstacles < obstacleCount; i++) {
            const laneIndex = lanes[i];
            const laneX = LANE_POSITIONS[laneIndex];
            const laneDirection = LANE_DIRECTIONS[laneIndex];
            const obstacleType = this.getRandomObstacleType();
            const spawnY = this.getObstacleSpawnY(obstacleType, laneDirection, createdObstacles);

            if (this.hasFuelNearLane(laneIndex, spawnY, FUEL_PICKUP_OBSTACLE_CLEAR_Y)) {
                continue;
            }

            this.createObstacle(
                laneX,
                spawnY,
                obstacleType,
                laneDirection
            );
            createdObstacles++;
        }
    }

    createObstacle(x, y, type, direction) {
        const obstacle = this.obstacles.create(x, y, type.key);
        obstacle.setOrigin(0.5);
        obstacle.setDepth(8);
        obstacle.body.setSize(type.bodyWidth, type.bodyHeight, true);
        obstacle.obstacleType = type.key;
        obstacle.trafficDirection = direction;
        obstacle.directionSpeed = OBSTACLE_DIRECTION_SPEED[direction];
        obstacle.setAngle(direction === 'opposite' ? 180 : 0);
        this.setupObstacleSpeed(obstacle);
    }

    getObstacleSpawnY(type, direction, index) {
        return -type.spawnOffset - (index * 110);
    }

    getRandomObstacleType() {
        return OBSTACLE_TYPES[Phaser.Math.Between(0, OBSTACLE_TYPES.length - 1)];
    }

    getDoubleObstacleChance(distance) {
        return Phaser.Math.Clamp(0.12 + (this.difficultyTier * 0.08) + (distance / 2600), 0.12, 0.82);
    }

    getTripleObstacleChance(distance) {
        return Phaser.Math.Clamp(((this.difficultyTier - 1) * 0.07) + ((distance - 500) / 3600), 0, 0.55);
    }

    getFourObstacleChance(distance) {
        return Phaser.Math.Clamp(((this.difficultyTier - 4) * 0.04) + ((distance - 2000) / 6000), 0, 0.28);
    }

    setupObstacleSpeed(obstacle) {
        this.setObstacleSpeedMode(obstacle, 'normal');
        obstacle.nextSpeedChangeAt = obstacle.trafficDirection === 'opposite'
            ? this.getNextObstacleSpeedChangeTime(this.time.now)
            : Number.POSITIVE_INFINITY;
    }

    changeObstacleSpeed(obstacle, time) {
        this.setObstacleSpeedMode(obstacle, this.pickObstacleSpeedMode());
        obstacle.nextSpeedChangeAt = this.getNextObstacleSpeedChangeTime(time);
    }

    pickObstacleSpeedMode() {
        const distanceFactor = Phaser.Math.Clamp(this.distanceTravelled / 1800, 0, 1);
        const roll = Phaser.Math.FloatBetween(0, 1);
        const fastChance = 0.2 + (distanceFactor * 0.28);
        const slowChance = 0.22 - (distanceFactor * 0.08);

        if (roll < fastChance) return 'fast';
        if (roll < fastChance + slowChance) return 'slow';
        return 'normal';
    }

    setObstacleSpeedMode(obstacle, mode) {
        obstacle.speedMode = mode;

        if (mode === 'fast') {
            obstacle.speedMultiplier = Phaser.Math.FloatBetween(
                OBSTACLE_BASE_SPEED_MULTIPLIER + 0.25,
                OBSTACLE_MAX_SPEED_MULTIPLIER
            );
            obstacle.setTint(0xff9f1c);
            return;
        }

        if (mode === 'slow') {
            obstacle.speedMultiplier = Phaser.Math.FloatBetween(
                OBSTACLE_MIN_SPEED_MULTIPLIER,
                OBSTACLE_BASE_SPEED_MULTIPLIER - 0.15
            );
            obstacle.setTint(0x7bdff2);
            return;
        }

        obstacle.speedMultiplier = Phaser.Math.FloatBetween(1, OBSTACLE_BASE_SPEED_MULTIPLIER + 0.12);
        obstacle.clearTint();
    }

    getNextObstacleSpeedChangeTime(time) {
        return time + Phaser.Math.Between(
            OBSTACLE_SPEED_CHANGE_MIN,
            OBSTACLE_SPEED_CHANGE_MAX
        );
    }

    hitObstacle() {
        if (this.gameState !== 'playing') return;

        this.endRun();
    }

    endRun() {
        if (this.gameState === 'gameover') return;

        this.gameState = 'gameover';
        this.updateBestDistance();
        this.spawnTimer.paused = true;
        this.setEnvironmentTimersPaused(true);
        this.physics.pause();
        this.obstacles.clear(true, true);
        this.clearFuelPickups();
        this.clearEnvironment();
        this.player.disableBody(true, true);
        this.setFuelUiVisible(false);

        this.messageText.setVisible(false);
        this.announcementText.setVisible(false);
        this.tweens.killTweensOf(this.announcementText);
        this.showGameOverMenu();
    }
}

const config = {
    type: Phaser.AUTO,
    parent: 'game',
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: '#000000',
    physics: {
        default: 'arcade',
        arcade: {
            debug: false
        }
    },
    scene: RacingScene
};

new Phaser.Game(config);
