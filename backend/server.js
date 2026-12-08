
const express = require("express");
const cors = require("cors");
const pool = require("./db");

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

// Home page
app.get("/", function(req, res) {
    res.send("FlowThru Backend Server is Running!");
});

// Test PostgreSQL connection
app.get("/test-db", async function(req, res) {
    try {
        const result = await pool.query("SELECT NOW()");
        res.send("Database connected successfully!");
    } catch (error) {
        console.error(error);
        res.status(500).send("Database connection failed.");
    }
});


// Get all customer orders with their items
app.get("/api/orders", async function(req, res) {
    try {
        const result = await pool.query(`
            SELECT orders.*,
                COALESCE(
                    (
                        SELECT json_agg(
                            json_build_object(
                                'name', order_items.item_name,
                                'category', order_items.category,
                                'price', order_items.price
                            )
                            ORDER BY order_items.id
                        )
                        FROM order_items
                        WHERE order_items.order_id = orders.id
                    ),
                    '[]'::json
                ) AS items
            FROM orders
            ORDER BY orders.created_at DESC
        `);

        res.json(result.rows);

    } catch (error) {
        console.error(error);

        res.status(500).json({
            error: "Could not retrieve orders"
        });
    }
});


// Save customer orders, items, and payment information
app.post("/api/orders", async function(req, res) {

    const order = req.body;
    const orderType = order.type || "Drive-Thru";

    const isFrontOrder =
        orderType === "Dine-In" ||
        orderType === "Carryout";

    const paymentMethod = isFrontOrder
        ? order.paymentMethod
        : null;

    if (isFrontOrder &&
        !["Cash", "Card"].includes(paymentMethod)) {

        return res.status(400).json({
            error: "A valid payment method is required"
        });
    }

    let client;

    try {
        client = await pool.connect();

        await client.query("BEGIN");

        const result = await client.query(
            `INSERT INTO orders
            (
                customer_name,
                car_description,
                lane,
                order_type,
                total,
                status,
                payment_method,
                paid
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING *`,
            [
                order.customerName,
                order.carDescription || null,
                order.lane || null,
                orderType,
                order.total,
                isFrontOrder ? "Submitted" : "Stored",
                paymentMethod,
                isFrontOrder
            ]
        );

        const savedOrder = result.rows[0];

        if (Array.isArray(order.items)) {

            for (const item of order.items) {

                await client.query(
                    `INSERT INTO order_items
                    (order_id, item_name, category, price)
                    VALUES ($1, $2, $3, $4)`,
                    [
                        savedOrder.id,
                        item.name,
                        item.category,
                        item.price
                    ]
                );
            }
        }

        await client.query("COMMIT");

        res.status(201).json(savedOrder);

    } catch (error) {

        if (client) {
            await client.query("ROLLBACK");
        }

        console.error(error);

        res.status(500).json({
            error: "Could not save order"
        });

    } finally {

        if (client) {
            client.release();
        }
    }
});


// Update order status with readiness validation
app.patch("/api/orders/:id/status", async function(req, res) {

    const orderId = req.params.id;
    const status = req.body.status;

    if (!["Sent to Pickup", "Completed"].includes(status)) {
        return res.status(400).json({
            error: "Invalid order status"
        });
    }

    try {
        let result;

        if (status === "Completed") {

            result = await pool.query(`
                UPDATE orders
                SET status = 'Completed'
                WHERE id = $1

                AND (
                    (
                        order_type = 'Drive-Thru'
                        AND status = 'Sent to Pickup'
                        AND (
                            bagged = TRUE
                            OR NOT EXISTS (
                                SELECT 1 FROM order_items
                                WHERE order_id = orders.id
                                AND category = 'Food'
                            )
                        )
                    )
                    OR
                    (
                        order_type IN ('Dine-In', 'Carryout')
                        AND status = 'Submitted'
                        AND (
                            front_bagged = TRUE
                            OR NOT EXISTS (
                                SELECT 1 FROM order_items
                                WHERE order_id = orders.id
                                AND category = 'Food'
                            )
                        )
                    )
                )

                AND (
                    drinks_ready = TRUE
                    OR NOT EXISTS (
                        SELECT 1 FROM order_items
                        WHERE order_id = orders.id
                        AND category = 'Drinks'
                    )
                )

                AND EXISTS (
                    SELECT 1 FROM order_items
                    WHERE order_id = orders.id
                )

                RETURNING *
            `, [orderId]);

        } else {

            result = await pool.query(`
                UPDATE orders
                SET status = 'Sent to Pickup',
                 sent_to_pickup_at = CURRENT_TIMESTAMP
                WHERE id = $1
                AND paid = TRUE
                AND order_type = 'Drive-Thru'
                AND status = 'Stored'
                RETURNING *
            `, [orderId]);
        }

        if (result.rows.length === 0) {
            return res.status(400).json({
                error: "Order not found, not ready, or invalid status transition"
            });
        }

        res.json(result.rows[0]);

    } catch (error) {
        console.error(error);

        res.status(500).json({
            error: "Could not update order status"
        });
    }
});



// Mark food as ready
app.patch("/api/orders/:id/food-ready", async function(req, res) {
    const orderId = req.params.id;

    try {
        const result = await pool.query(`
            UPDATE orders
            SET food_ready = TRUE
            WHERE id = $1
            RETURNING *
        `, [orderId]);

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: "Order not found"
            });
        }

        res.json(result.rows[0]);

    } catch (error) {
        console.error(error);

        res.status(500).json({
            error: "Could not update food status"
        });
    }
});


// Mark drinks as ready
app.patch("/api/orders/:id/drinks-ready", async function(req, res) {
    const orderId = req.params.id;

    try {
        const result = await pool.query(`
            UPDATE orders
            SET drinks_ready = TRUE
            WHERE id = $1
            RETURNING *
        `, [orderId]);

        if (result.rows.length === 0) {
            return res.status(404).json({
                error: "Order not found"
            });
        }

        res.json(result.rows[0]);

    } catch (error) {
        console.error(error);

        res.status(500).json({
            error: "Could not update drinks status"
        });
    }
});


// Mark drive-thru food as bagged
app.patch("/api/orders/:id/bagged", async function(req, res) {
    const orderId = req.params.id;

    try {
        const result = await pool.query(`
            UPDATE orders
            SET bagged = TRUE
            WHERE id = $1
            AND order_type = 'Drive-Thru'
            AND status <> 'Completed'
            AND food_ready = TRUE
            AND EXISTS (
                SELECT 1 FROM order_items
                WHERE order_id = orders.id
                AND category = 'Food'
            )
            RETURNING *
        `, [orderId]);

        if (result.rows.length === 0) {
            return res.status(400).json({
                error: "Order not found or food is not ready"
            });
        }

        res.json(result.rows[0]);

    } catch (error) {
        console.error(error);

        res.status(500).json({
            error: "Could not update bagging status"
        });
    }
});


// Mark front counter food as bagged
app.patch("/api/orders/:id/front-bagged", async function(req, res) {
    const orderId = req.params.id;

    try {
        const result = await pool.query(`
            UPDATE orders
            SET front_bagged = TRUE
            WHERE id = $1
            AND order_type IN ('Dine-In', 'Carryout')
            AND status <> 'Completed'
            AND food_ready = TRUE
            AND EXISTS (
                SELECT 1 FROM order_items
                WHERE order_id = orders.id
                AND category = 'Food'
            )
            RETURNING *
        `, [orderId]);

        if (result.rows.length === 0) {
            return res.status(400).json({
                error: "Order not found or food is not ready"
            });
        }

        res.json(result.rows[0]);

    } catch (error) {
        console.error(error);

        res.status(500).json({
            error: "Could not update front bagging status"
        });
    }
});


// Process simulated customer payment
app.patch("/api/orders/:id/payment", async function(req, res) {

    const orderId = req.params.id;
    const paymentMethod = req.body.paymentMethod;

    if (!["Cash", "Card"].includes(paymentMethod)) {
        return res.status(400).json({
            error: "Invalid payment method"
        });
    }

    try {
        const result = await pool.query(`
            UPDATE orders
            SET payment_method = $1,
                paid = TRUE
            WHERE id = $2
            AND paid = FALSE
            AND status IN ('Stored', 'Submitted')
            RETURNING *
        `, [paymentMethod, orderId]);

        if (result.rows.length === 0) {
            return res.status(400).json({
                error: "Order not found, already paid, or invalid status"
            });
        }

        res.json(result.rows[0]);

    } catch (error) {
        console.error(error);

        res.status(500).json({
            error: "Could not process payment"
        });
    }
});


// Start Express server
app.listen(PORT, function() {
    console.log("FlowThru server running on port " + PORT);
});

