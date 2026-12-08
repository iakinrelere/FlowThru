
const API_URL = "http://localhost:3000/api/orders";

let currentOrder = [];
let total = 0;

let isLoadingDrinks = false;
let isUpdatingDrinks = false;

const menuDiv = document.getElementById("menu-items");

// Display menu
menu.forEach(function(item) {
    let button = document.createElement("button");

    button.textContent = item.name + " - $" + item.price.toFixed(2);

    button.onclick = function() {
        currentOrder.push(item);
        total += item.price;
        displayOrder();
    };

    menuDiv.appendChild(button);
});

// Display current order
function displayOrder() {
    let orderDiv = document.getElementById("order-items");
    orderDiv.innerHTML = "";

    currentOrder.forEach(function(item) {
        let p = document.createElement("p");

        p.textContent = item.name + " - $" + item.price.toFixed(2);

        orderDiv.appendChild(p);
    });

    document.getElementById("total").textContent = total.toFixed(2);
}

// Process payment and submit order
document.getElementById("submit-order").onclick = async function() {

    if (currentOrder.length === 0) {
        alert("Please select an item first.");
        return;
    }

    let customerName = document.getElementById("customerName").value.trim();

    if (customerName === "") {
        alert("Please enter the customer's name.");
        return;
    }

    let paymentMethod = document.getElementById("payment-method").value;

    if (!["Cash", "Card"].includes(paymentMethod)) {
        alert("Please select a payment method.");
        return;
    }

    let newOrder = {
        customerName: customerName,
        type: document.getElementById("order-type").value,
        items: currentOrder,
        total: total,
        status: "Submitted",
        paymentMethod: paymentMethod
    };

    const submitButton = document.getElementById("submit-order");

    submitButton.disabled = true;

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(newOrder)
        });

        if (!response.ok) {
            throw new Error("Could not submit order");
        }

        const savedOrder = await response.json();

        console.log("Saved front counter order:", savedOrder);

        alert("Payment received and order submitted!");

        currentOrder = [];
        total = 0;

        document.getElementById("customerName").value = "";
        document.getElementById("payment-method").value = "";

        displayOrder();

        loadFrontDrinks();

    } catch (error) {
        console.error(error);
        alert("Could not submit order. Please try again.");

    } finally {
        submitButton.disabled = false;
    }
};


// Display pending front counter drinks
async function loadFrontDrinks() {

    if (isLoadingDrinks || isUpdatingDrinks) return;

    isLoadingDrinks = true;

    const drinksDiv = document.getElementById("front-drink-orders");

    try {
        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error("Could not retrieve orders");
        }

        const orders = await response.json();

        if (isUpdatingDrinks) return;

        drinksDiv.innerHTML = "";

        const drinkOrders = orders.filter(function(order) {
            return (
                order.order_type === "Dine-In" ||
                order.order_type === "Carryout"
            ) &&
            order.status === "Submitted" &&
            order.paid === true &&
            !order.drinks_ready &&
            order.items.some(function(item) {
                return item.category === "Drinks";
            });
        });

        if (drinkOrders.length === 0) {
            drinksDiv.textContent = "No pending front counter drinks.";
            return;
        }

        drinkOrders.forEach(function(order) {

            let drinkItems = order.items.filter(function(item) {
                return item.category === "Drinks";
            });

            let div = document.createElement("div");

            let heading = document.createElement("h3");
            heading.textContent = "Customer: " + order.customer_name;

            let type = document.createElement("p");
            type.textContent = "Order Type: " + order.order_type;

            let items = document.createElement("p");
            items.textContent = "Drinks: " +
                drinkItems.map(function(item) {
                    return item.name;
                }).join(", ");

            let button = document.createElement("button");
            button.textContent = "Mark Drinks Ready";

            button.onclick = async function() {

                if (isUpdatingDrinks) return;

                isUpdatingDrinks = true;
                button.disabled = true;

                try {
                    const response = await fetch(
                        `${API_URL}/${order.id}/drinks-ready`,
                        {
                            method: "PATCH"
                        }
                    );

                    if (!response.ok) {
                        throw new Error("Could not update drinks");
                    }

                    alert("Drinks marked as ready!");

                } catch (error) {
                    console.error(error);
                    alert("Could not update drinks status.");
                    button.disabled = false;

                } finally {
                    isUpdatingDrinks = false;
                    loadFrontDrinks();
                }
            };

            div.appendChild(heading);
            div.appendChild(type);
            div.appendChild(items);
            div.appendChild(button);
            div.appendChild(document.createElement("hr"));

            drinksDiv.appendChild(div);
        });

    } catch (error) {
        console.error(error);
        drinksDiv.textContent = "Could not load pending drinks.";

    } finally {
        isLoadingDrinks = false;
    }
}

loadFrontDrinks();

// Automatically refresh pending drinks every 3 seconds
setInterval(loadFrontDrinks, 3000);
