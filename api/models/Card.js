const BaseModel = require('./BaseModel');

class Card extends BaseModel {
    constructor() {
        super('event_cards'); // Default to event cards, but methods work for both
    }

    // Event Cards
    async createEventCard(text, impacts = {}) {
        const sql = `
            INSERT INTO event_cards (text, impact_innovation, impact_justice, impact_sustainability) 
            VALUES (?, ?, ?, ?)
        `;
        
        try {
            const result = await this.db.run(sql, [
                text,
                impacts.innovation || 0,
                impacts.justice || 0,
                impacts.sustainability || 0
            ]);
            return { id: result.id, text, ...impacts };
        } catch (error) {
            throw new Error(`Error creating event card: ${error.message}`);
        }
    }

    async getAllEventCards() {
        const sql = 'SELECT * FROM event_cards ORDER BY id ASC';
        try {
            return await this.db.all(sql);
        } catch (error) {
            throw new Error(`Error getting event cards: ${error.message}`);
        }
    }

    async getEventCardById(id) {
        const sql = 'SELECT * FROM event_cards WHERE id = ?';
        try {
            return await this.db.get(sql, [id]);
        } catch (error) {
            throw new Error(`Error getting event card by id: ${error.message}`);
        }
    }

    async getRandomEventCard(roundId) {
        // Get event cards that haven't been used in this lab yet
        const sql = `
            SELECT ec.* FROM event_cards ec
            WHERE ec.id NOT IN (
                SELECT re.event_card_id 
                FROM round_events re
                JOIN rounds r ON re.round_id = r.id
                JOIN labs l ON r.lab_id = l.id
                WHERE l.id = (
                    SELECT lab_id FROM rounds WHERE id = ?
                )
            )
            ORDER BY RANDOM()
            LIMIT 1
        `;
        
        try {
            return await this.db.get(sql, [roundId]);
        } catch (error) {
            throw new Error(`Error getting random event card: ${error.message}`);
        }
    }

    // Impact Cards
    async createImpactCard(text, impacts = {}) {
        const sql = `
            INSERT INTO impact_cards (text, impact_innovation, impact_justice, impact_sustainability) 
            VALUES (?, ?, ?, ?)
        `;
        
        try {
            const result = await this.db.run(sql, [
                text,
                impacts.innovation || 0,
                impacts.justice || 0,
                impacts.sustainability || 0
            ]);
            return { id: result.id, text, ...impacts };
        } catch (error) {
            throw new Error(`Error creating impact card: ${error.message}`);
        }
    }

    async getAllImpactCards() {
        const sql = 'SELECT * FROM impact_cards ORDER BY id ASC';
        try {
            return await this.db.all(sql);
        } catch (error) {
            throw new Error(`Error getting impact cards: ${error.message}`);
        }
    }

    async getImpactCardById(id) {
        const sql = 'SELECT * FROM impact_cards WHERE id = ?';
        try {
            return await this.db.get(sql, [id]);
        } catch (error) {
            throw new Error(`Error getting impact card by id: ${error.message}`);
        }
    }

    async getRandomImpactCard(roundId) {
        // Get impact cards that haven't been used in this lab yet
        const sql = `
            SELECT ic.* FROM impact_cards ic
            WHERE ic.id NOT IN (
                SELECT ric.impact_card_id 
                FROM round_impact_cards ric
                JOIN rounds r ON ric.round_id = r.id
                JOIN labs l ON r.lab_id = l.id
                WHERE l.id = (
                    SELECT lab_id FROM rounds WHERE id = ?
                )
            )
            ORDER BY RANDOM()
            LIMIT 1
        `;
        
        try {
            return await this.db.get(sql, [roundId]);
        } catch (error) {
            throw new Error(`Error getting random impact card: ${error.message}`);
        }
    }

    // Society Events
    async createSocietyEvent(name, description, effectJson) {
        const sql = `
            INSERT INTO society_events (name, description, effect_json) 
            VALUES (?, ?, ?)
        `;
        
        try {
            const result = await this.db.run(sql, [name, description, effectJson]);
            return { id: result.id, name, description, effect_json: effectJson };
        } catch (error) {
            throw new Error(`Error creating society event: ${error.message}`);
        }
    }

    async getAllSocietyEvents() {
        const sql = 'SELECT * FROM society_events ORDER BY id ASC';
        try {
            return await this.db.all(sql);
        } catch (error) {
            throw new Error(`Error getting society events: ${error.message}`);
        }
    }

    async getRandomSocietyEvent() {
        const sql = 'SELECT * FROM society_events ORDER BY RANDOM() LIMIT 1';
        try {
            return await this.db.get(sql);
        } catch (error) {
            throw new Error(`Error getting random society event: ${error.message}`);
        }
    }

    // Get cards used in a specific round
    async getRoundCards(roundId) {
        const sql = `
            SELECT 
                'event' as card_type,
                ec.id,
                ec.text,
                ec.impact_innovation,
                ec.impact_justice,
                ec.impact_sustainability
            FROM event_cards ec
            JOIN round_events re ON ec.id = re.event_card_id
            WHERE re.round_id = ?
            
            UNION ALL
            
            SELECT 
                'impact' as card_type,
                ic.id,
                ic.text,
                ic.impact_innovation,
                ic.impact_justice,
                ic.impact_sustainability
            FROM impact_cards ic
            JOIN round_impact_cards ric ON ic.id = ric.impact_card_id
            WHERE ric.round_id = ?
            
            UNION ALL
            
            SELECT 
                'society' as card_type,
                se.id,
                se.name as text,
                0 as impact_innovation,
                0 as impact_justice,
                0 as impact_sustainability
            FROM society_events se
            JOIN round_society_events rse ON se.id = rse.society_event_id
            WHERE rse.round_id = ?
        `;
        
        try {
            return await this.db.all(sql, [roundId, roundId, roundId]);
        } catch (error) {
            throw new Error(`Error getting round cards: ${error.message}`);
        }
    }
}

module.exports = new Card();
