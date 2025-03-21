// Configuration constants that can be adjusted
const CONFIG = {
    // World settings
    WORLD: {
        GRAVITY: 0.05,
        TERRAIN_SIZE: 1000,
        DRAW_DISTANCE: 500,
        SKY_COLOR: 0x87CEEB,
        GROUND_COLOR: 0x3A9D23,
        AMBIENT_LIGHT_INTENSITY: 0.6
    },
    
    // Avatar settings
    AVATAR: {
        MOVE_SPEED: 5, 
        JUMP_FORCE: 5, 
        FLY_SPEED: 8,  
        DEFAULT_SHAPE: 'human',
        DEFAULT_COLOR: '#6495ED'
    },
    
    // Economy settings
    ECONOMY: {
        CURRENCY_NAME: 'Credits',
        STARTING_BALANCE: 1000,
        LAND_COST_PER_UNIT: 10
    },
    
    // UI settings
    UI: {
        CHAT_MESSAGE_LIMIT: 50
    },
    
    // Development settings
    DEBUG: false
};