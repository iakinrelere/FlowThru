
const API_URL = "http://localhost:3000/api/orders";

const frontDiv = document.getElementById("front-orders");

let isLoading = false;
let isUpdating = false;

async function loadFrontPickupOrders() {

    if (isLoading || isUpdating) return;

    isLoading = true;

    try {
        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error("Could not retrieve orders");
        }

        const orders = await response.json();

        if (isUpdating) return;

        frontDiv.innerHTML = "";

        const frontOrders = orders.filter(function(order) {
            return (
                order.order_type === "Dine-In" ||
                order.order_type === "Carryout"
            ) && order.status === "Submitted";
        });

        if (frontOrders.length === 0) {
            frontDiv.textContent = "No front counter orders yet.";
            return;
        }

        frontOrders.forEach(function(order) {

            let div = document.createElement("div");

            let heading = document.createElement("h3");
            heading.textContent = "Customer: " + order.customer_name;

            let type = document.createElement("p");
            type.textContent = "Type: " + order.order_type;

            let items = document.createElement("p");
            items.textContent = "Items: " +
                order.items.map(function(item) {
                    return item.name;
                }).join(", ");

            let total = document.createElement("p");
            total.textContent = "Total: $" +
                Number(order.total).toFixed(2);

            let hasFood = order.items.some(function(item) {
                return item.category === "Food";
            });

            let hasDrinks = order.items.some(function(item) {
                return item.category === "Drinks";
            });

            let foodReady = !hasFood || order.front_bagged;
            let drinksReady = !hasDrinks || order.drinks_ready;

            let allReady = foodReady && drinksReady;

            let foodStatus = document.createElement("p");
            foodStatus.textContent = "Food: " +
                (!hasFood ? "Not ordered" :
                foodReady ? "Bagged" : "Preparing");

            let drinkStatus = document.createElement("p");
            drinkStatus.textContent = "Drinks: " +
                (!hasDrinks ? "Not ordered" :
                drinksReady ? "Ready" : "Preparing");

            let button = document.createElement("button");
            button.textContent = "Complete Order";
            button.disabled = !allReady;

            button.onclick = async function() {

                if (isUpdating) return;

                isUpdating = true;
                button.disabled = true;

                try {
                    const response = await fetch(
                        `${API_URL}/${order.id}/status`,
                        {
                            method: "PATCH",
                            headers: {
                                "Content-Type": "application/json"
                            },
                            body: JSON.stringify({
                                status: "Completed"
                            })
                        }
                    );

                    if (!response.ok) {
                        throw new Error("Could not complete order");
                    }

                    alert("Order completed!");

                } catch (error) {
                    console.error(error);
                    alert("Could not complete order.");
                    button.disabled = !allReady;

                } finally {
                    isUpdating = false;
                    loadFrontPickupOrders();
                }
            };

            div.appendChild(heading);
            div.appendChild(type);
            div.appendChild(items);
            div.appendChild(total);
            div.appendChild(foodStatus);
            div.appendChild(drinkStatus);
            div.appendChild(button);
            div.appendChild(document.createElement("hr"));

            frontDiv.appendChild(div);
        });

    } catch (error) {
        console.error(error);
        frontDiv.textContent = "Could not load front pickup orders.";

    } finally {
        isLoading = false;
    }
}

loadFrontPickupOrders();

// Automatically refresh every 3 seconds
setInterval(loadFrontPickupOrders, 3000);
