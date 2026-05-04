-stats for social trading provider profile{
    1. equity = int
    2. return = %
    3. max drawdown = %
    4. total profit = int
    5. investors = int
    6. investors equity = int
    7. age = int (days)
    8.performance fee = 
    9. balance = int
    10.average return = %
}

-stats for social trading provider{
    1.return (total) = %
    2.return (1D) = %   
    3.age (days) = int
    4.equity = in
    5. performance fee
    return period {
        all time
        half year
        quarter
        month
        week
        day
    }
}

-stats for social trading follower (client) {
    1.subscriptions activity {
        1.active
        2.inactive
    }
    2.profit {
        1.this month
        2.previous month
    }
    3.performance fee {
        1.this month
        2.previous month
    }
    4. section to show providers
}

-client dashboard in front{
    1.manage auth data (email, password)
    2.manage social trade providers, monitor stats.
    3.
}
-second peyment method = exchange (request through ticket) {
    submits ticket to deposit, gets a 30min etc window to transfer and send the recipt after confirmation by support
}

-third payment method = topchange {
    note for users that this method is only available to those who already have account in top change. {
        
    }
}

-account manager for clients in backend {
    changing email, password, revoking kyc etc..
}

-better wallet moderation

-provider tab in support dashboard only accesible to admin role

-support should be able to answer ticket or chat without accepting it. (important)